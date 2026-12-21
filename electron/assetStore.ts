import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import iconv from 'iconv-lite';
import type {
  AppSettings,
  BondState,
  CoatingAsset,
  FormId,
  ModelFormat,
  VmdMotionAsset,
  VoiceAsset,
  VoiceEventType,
} from '../src/core/types';
import { matchFileToOfficialLine } from '../src/core/officialVoices';

export interface AssetManifest {
  coatings: CoatingAsset[];
  vmds: VmdMotionAsset[];
  voices: VoiceAsset[];
}

/**
 * Classifies a downloaded model file/archive by filename into the matching Selena / Melusine / Draco form.
 * Returns null if the filename does not appear to be a self-contained 3D model package
 * (only .zip / .vrm / .glb are auto-captured so personal files in Downloads are never touched).
 */
export function detectSelenaFormFromFilename(fileName: string, fallbackForm: FormId = 'pianissimo'): FormId | null {
  const lower = fileName.toLowerCase();
  // Ignore partial/temporary browser download artifacts
  if (/\.(crdownload|part|tmp|opdownload|download)$/i.test(lower)) return null;
  // Only auto-watch self-contained packages/single-file 3D models
  if (!/\.(zip|vrm|glb)$/i.test(lower)) return null;

  // 1. Fairy Knight Lancelot / Mélusine (FGO)
  const isMelusine =
    /梅柳齐娜|梅柳齊娜|妖兰|妖蘭|妖精骑士|妖精騎士|melusine|mélusine|メリュジーヌ|fairy[\s_-]*knight[\s_-]*lancelot/.test(
      lower,
    );
  if (isMelusine) {
    const isRuler = /泳装|泳裝|ruler|水着|翁蒂娜|undine|summer|夏日/.test(lower);
    if (isRuler) {
      if (/翁蒂娜|undine|三破|3破|asc[\s_-]*3|stage[\s_-]*3/.test(lower)) return 'melusine_ruler_3';
      if (/水妖精|二破|2破|asc[\s_-]*2|stage[\s_-]*2/.test(lower)) return 'melusine_ruler_2';
      return 'melusine_ruler_1';
    }
    if (/赤热|赤熱|red[\s_-]*shift|redshift|灵衣|靈衣/.test(lower)) return 'melusine_lancer_red';
    if (/阿尔比恩|阿爾比恩|albion|三破|3破|asc[\s_-]*3|stage[\s_-]*3/.test(lower)) return 'melusine_lancer_3';
    if (/轻甲|輕甲|一破|1破|asc[\s_-]*1|stage[\s_-]*1/.test(lower)) return 'melusine_lancer_1';
    return 'melusine_lancer_2';
  }

  // 2. Sodom's Beast / Draco (FGO)
  const isDraco = /德拉科|所多玛|所多瑪|draco|sodom|ドラコー/.test(lower);
  if (isDraco) {
    if (/queen|女皇|兽化|獸化|堕天|墮天|boss/.test(lower)) return 'draco_queen';
    if (/alter[\s_-]*ego|alterego|arcade|街机|街機|\bae\b/.test(lower)) return 'draco_alterego';
    if (/天动说|天動説|成女|成长|成長|adult|geocentric|三破|3破|asc[\s_-]*3|stage[\s_-]*3/.test(lower)) {
      return 'draco_beast_3';
    }
    if (/兽甲|獸甲|二破|2破|asc[\s_-]*2|stage[\s_-]*2/.test(lower)) return 'draco_beast_2';
    if (/幼体|幼體|一破|1破|asc[\s_-]*1|stage[\s_-]*1/.test(lower)) return 'draco_beast_1';
    return 'draco_beast_3';
  }

  // 3. Selena (Punishing: Gray Raven)
  const isTempest = /岚音|tempest|宁芙|nymph|暴风|咏叹/.test(lower);
  const isCapriccio = /幻奏|capriccio|落华|晴喻|鸢歌|随想/.test(lower);
  const isPianissimo = /希声|pianissimo|汐光|曳影|缘纺|祈糸/.test(lower);
  const isOpera = /歌剧|opera|艺术协会|wgaa|人类/.test(lower);
  const isSiren = /塞壬|siren/.test(lower);
  const isSelena = /赛琳娜|賽琳娜|selena|sailinna|セレーナ/.test(lower);

  if (isPianissimo) return 'pianissimo';
  if (isCapriccio) return 'capriccio';
  if (isTempest) return 'tempest';
  if (isSiren) return 'siren';
  if (isOpera && isSelena) return 'opera';
  if (isSelena) return fallbackForm;
  return null;
}

export class SelenaAssetStore {
  public readonly baseDir: string;
  private readonly settingsPath: string;
  private readonly bondPath: string;
  private readonly manifestPath: string;
  private readonly coatingsDir: string;
  private readonly vmdsDir: string;
  private readonly voicesDir: string;

  constructor(userDataDir: string) {
    this.baseDir = path.join(userDataDir, 'selena-resonance-data');
    this.settingsPath = path.join(this.baseDir, 'settings.json');
    this.bondPath = path.join(this.baseDir, 'bond.json');
    this.manifestPath = path.join(this.baseDir, 'manifest.json');
    this.coatingsDir = path.join(this.baseDir, 'coatings');
    this.vmdsDir = path.join(this.baseDir, 'vmds');
    this.voicesDir = path.join(this.baseDir, 'voices');

    for (const dir of [this.baseDir, this.coatingsDir, this.vmdsDir, this.voicesDir]) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  public toAssetUrl(absFilePath: string): string {
    const rel = path.relative(this.baseDir, absFilePath).replace(/\\/g, '/');
    const encoded = rel
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `selena-asset://local/${encoded}`;
  }

  public resolveAssetUrlToFile(urlString: string): string | null {
    try {
      const parsed = new URL(urlString);
      const rawRel = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
      const candidate = path.resolve(this.baseDir, rawRel);
      const normalizedBase = path.resolve(this.baseDir) + path.sep;
      if (!candidate.startsWith(normalizedBase)) {
        return null;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
      // Case-insensitive fallback lookup inside the same parent directory (common in PMX texture references)
      const parentDir = path.dirname(candidate);
      const targetName = path.basename(candidate).toLowerCase();
      if (fs.existsSync(parentDir) && fs.statSync(parentDir).isDirectory()) {
        const entries = fs.readdirSync(parentDir);
        const match = entries.find((e) => e.toLowerCase() === targetName);
        if (match) {
          return path.join(parentDir, match);
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  public loadAll() {
    const settings = this.readJson<Partial<AppSettings>>(this.settingsPath);
    const bond = this.readJson<Partial<BondState>>(this.bondPath);
    const manifest = this.readJson<AssetManifest>(this.manifestPath) ?? {
      coatings: [],
      vmds: [],
      voices: [],
    };
    return {
      settings,
      bond,
      coatings: manifest.coatings ?? [],
      vmds: manifest.vmds ?? [],
      voices: manifest.voices ?? [],
    };
  }

  public saveSettings(settings: AppSettings) {
    fs.writeFileSync(this.settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
  }

  public saveBond(bond: BondState) {
    fs.writeFileSync(this.bondPath, JSON.stringify(bond, null, 2), 'utf-8');
  }

  private saveManifest(manifest: AssetManifest) {
    fs.writeFileSync(this.manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  }

  private readJson<T>(filePath: string): T | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
    } catch {
      return null;
    }
  }

  private decodeZipFileName(bytes: Uint8Array): string {
    const buf = Buffer.from(bytes);
    const utf8 = buf.toString('utf8');
    // If valid UTF-8 with no replacement chars, keep it
    if (!utf8.includes('\uFFFD')) return utf8;
    // Try GBK (standard for Chinese Aplaybox archives), then Shift-JIS (Japanese MMD archives)
    const gbk = iconv.decode(buf, 'gbk');
    if (!gbk.includes('\uFFFD')) return gbk;
    return iconv.decode(buf, 'shift_jis');
  }

  private findMainModelFile(dir: string): { filePath: string; format: ModelFormat } | null {
    const allFiles: string[] = [];
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) walk(full);
        else allFiles.push(full);
      }
    };
    walk(dir);

    const pmx = allFiles.find((f) => /\.(pmx|pmd)$/i.test(f));
    if (pmx) return { filePath: pmx, format: 'pmx' };
    const vrm = allFiles.find((f) => /\.vrm$/i.test(f));
    if (vrm) return { filePath: vrm, format: 'vrm' };
    const glb = allFiles.find((f) => /\.(glb|gltf)$/i.test(f));
    if (glb) return { filePath: glb, format: 'glb' };
    const img2d = allFiles.find((f) => /\.(png|webp)$/i.test(f));
    if (img2d) return { filePath: img2d, format: 'sprite2d' };
    return null;
  }

  public hasImportedSourceFileKey(sourceFileKey: string): boolean {
    const current = this.loadAll();
    return current.coatings.some((c) => c.sourceFileKey === sourceFileKey);
  }

  private copyAllowedModelAssets(srcDir: string, destDir: string) {
    const allowedExt = /\.(pmx|pmd|vrm|glb|gltf|bin|png|jpg|jpeg|bmp|tga|sph|spa|webp|toon|fx|txt)$/i;
    const maxFiles = 400;
    const maxTotalBytes = 500 * 1024 * 1024;
    let fileCount = 0;
    let totalBytes = 0;

    const walkCopy = (curSrc: string, curDest: string, depth: number) => {
      if (depth > 4) return;
      for (const entry of fs.readdirSync(curSrc, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue;
        const srcFull = path.join(curSrc, entry.name);
        const dstFull = path.join(curDest, entry.name);
        if (entry.isDirectory()) {
          walkCopy(srcFull, dstFull, depth + 1);
        } else if (entry.isFile() && allowedExt.test(entry.name)) {
          const st = fs.statSync(srcFull);
          if (fileCount >= maxFiles || totalBytes + st.size > maxTotalBytes) {
            throw new Error('导入目录资源体积超出安全上限（最大 500MB / 400 个文件）');
          }
          fs.mkdirSync(path.dirname(dstFull), { recursive: true });
          fs.copyFileSync(srcFull, dstFull);
          fileCount += 1;
          totalBytes += st.size;
        }
      }
    };

    walkCopy(srcDir, destDir, 0);
  }

  public async importModelFromPath(
    sourcePath: string,
    formId: FormId,
    customName?: string,
    options?: { sourceFileKey?: string; sourceNote?: string },
  ): Promise<CoatingAsset> {
    if (!fs.existsSync(sourcePath)) {
      throw new Error('找不到所选模型文件或文件夹');
    }

    const id = `coating-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const destDir = path.join(this.coatingsDir, id);
    fs.mkdirSync(destDir, { recursive: true });

    const stat = fs.statSync(sourcePath);
    const baseName = path.basename(sourcePath, path.extname(sourcePath));

    try {
      if (stat.isDirectory()) {
        this.copyAllowedModelAssets(sourcePath, destDir);
      } else if (/\.zip$/i.test(sourcePath)) {
        const MAX_ZIP_BYTES = 250 * 1024 * 1024;
        const MAX_EXTRACTED_BYTES = 500 * 1024 * 1024;
        const MAX_ZIP_ENTRIES = 600;
        if (stat.size > MAX_ZIP_BYTES) {
          throw new Error('模型压缩包超过 250MB 安全限制');
        }
        const zipData = fs.readFileSync(sourcePath);
        const zip = await JSZip.loadAsync(zipData, {
          decodeFileName: (bytes) => this.decodeZipFileName(bytes as Uint8Array),
        });

        const resolvedDest = path.resolve(destDir) + path.sep;
        let extractedCount = 0;
        let extractedBytes = 0;
        for (const entry of Object.values(zip.files)) {
          if (entry.dir) continue;
          const cleanName = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
          if (!cleanName || cleanName.includes('__MACOSX')) continue;
          const outPath = path.resolve(destDir, cleanName);
          if (!outPath.startsWith(resolvedDest)) continue;
          extractedCount += 1;
          if (extractedCount > MAX_ZIP_ENTRIES) {
            throw new Error('压缩包内文件数量超过 600 个安全上限');
          }
          const content = await entry.async('nodebuffer');
          extractedBytes += content.length;
          if (extractedBytes > MAX_EXTRACTED_BYTES) {
            throw new Error('压缩包解压后体积超过 500MB 安全上限');
          }
          fs.mkdirSync(path.dirname(outPath), { recursive: true });
          fs.writeFileSync(outPath, content);
        }
      } else {
        const ext = path.extname(sourcePath).toLowerCase();
        if (ext === '.pmx' || ext === '.pmd' || ext === '.gltf') {
          // Copy only allowlisted model/texture assets from the sibling folder (never copy unrelated personal files)
          const parent = path.dirname(sourcePath);
          this.copyAllowedModelAssets(parent, destDir);
        } else {
          fs.copyFileSync(sourcePath, path.join(destDir, path.basename(sourcePath)));
        }
      }

      const found = this.findMainModelFile(destDir);
      if (!found) {
        fs.rmSync(destDir, { recursive: true, force: true });
        throw new Error('未在导入目录或压缩包中找到 .pmx / .vrm / .glb 3D 模型文件');
      }

      const coating: CoatingAsset = {
        id,
        formId,
        name: customName?.trim() || baseName,
        format: found.format,
        modelUrl: this.toAssetUrl(found.filePath),
        localDir: destDir,
        sourceNote: options?.sourceNote ?? `${found.format.toUpperCase()} 本地持久化`,
        sourceFileKey: options?.sourceFileKey,
        addedAt: Date.now(),
      };

      const current = this.loadAll();
      this.saveManifest({
        coatings: [coating, ...current.coatings],
        vmds: current.vmds,
        voices: current.voices,
      });
      return coating;
    } catch (err) {
      fs.rmSync(destDir, { recursive: true, force: true });
      throw err;
    }
  }

  public deleteCoating(coatingId: string) {
    const current = this.loadAll();
    const target = current.coatings.find((c) => c.id === coatingId);
    if (target?.localDir && fs.existsSync(target.localDir)) {
      fs.rmSync(target.localDir, { recursive: true, force: true });
    }
    this.saveManifest({
      coatings: current.coatings.filter((c) => c.id !== coatingId),
      vmds: current.vmds,
      voices: current.voices,
    });
  }

  public importVmdFromPath(sourcePath: string): VmdMotionAsset {
    const id = `vmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const destPath = path.join(this.vmdsDir, `${id}-${path.basename(sourcePath)}`);
    fs.copyFileSync(sourcePath, destPath);

    const vmd: VmdMotionAsset = {
      id,
      name: path.basename(sourcePath, path.extname(sourcePath)),
      url: this.toAssetUrl(destPath),
      addedAt: Date.now(),
    };
    const current = this.loadAll();
    this.saveManifest({
      coatings: current.coatings,
      vmds: [vmd, ...current.vmds],
      voices: current.voices,
    });
    return vmd;
  }

  public deleteVmd(vmdId: string) {
    const current = this.loadAll();
    const target = current.vmds.find((v) => v.id === vmdId);
    if (target) {
      const file = this.resolveAssetUrlToFile(target.url);
      if (file && fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
    this.saveManifest({
      coatings: current.coatings,
      vmds: current.vmds.filter((v) => v.id !== vmdId),
      voices: current.voices,
    });
  }

  public importVoiceFromPath(
    sourcePath: string,
    target: { event?: VoiceEventType; lineId?: string; formId?: FormId },
  ): VoiceAsset {
    const id = `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const destPath = path.join(this.voicesDir, `${id}-${path.basename(sourcePath)}`);
    fs.copyFileSync(sourcePath, destPath);

    const voice: VoiceAsset = {
      id,
      event: target.event,
      lineId: target.lineId,
      formId: target.formId,
      name: path.basename(sourcePath, path.extname(sourcePath)),
      url: this.toAssetUrl(destPath),
      addedAt: Date.now(),
    };
    const current = this.loadAll();
    const filtered = current.voices.filter((v) => {
      if (target.lineId && v.lineId === target.lineId) return false;
      if (!target.lineId && target.event && v.event === target.event) return false;
      return true;
    });
    this.saveManifest({
      coatings: current.coatings,
      vmds: current.vmds,
      voices: [voice, ...filtered],
    });
    return voice;
  }

  public importVoiceBatchFromPaths(
    filePaths: string[],
    formId: FormId,
  ): { voices: VoiceAsset[]; matchedCount: number; totalFiles: number } {
    const audioFiles = filePaths.filter((fp) => /\.(mp3|wav|ogg|flac|m4a)$/i.test(fp));
    const imported: VoiceAsset[] = [];
    const current = this.loadAll();
    const matchedLineIds = new Set<string>();

    for (const fp of audioFiles) {
      const matched = matchFileToOfficialLine(formId, path.basename(fp));
      if (!matched) continue;
      const id = `voice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const destPath = path.join(this.voicesDir, `${id}-${path.basename(fp)}`);
      fs.copyFileSync(fp, destPath);
      matchedLineIds.add(matched.id);
      imported.push({
        id,
        lineId: matched.id,
        formId,
        name: path.basename(fp, path.extname(fp)),
        url: this.toAssetUrl(destPath),
        addedAt: Date.now(),
      });
    }

    if (imported.length > 0) {
      const kept = current.voices.filter((v) => !v.lineId || !matchedLineIds.has(v.lineId));
      this.saveManifest({
        coatings: current.coatings,
        vmds: current.vmds,
        voices: [...imported, ...kept],
      });
    }

    return {
      voices: imported,
      matchedCount: imported.length,
      totalFiles: audioFiles.length,
    };
  }

  public deleteVoice(voiceId: string) {
    const current = this.loadAll();
    const target = current.voices.find((v) => v.id === voiceId);
    if (target) {
      const file = this.resolveAssetUrlToFile(target.url);
      if (file && fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
    this.saveManifest({
      coatings: current.coatings,
      vmds: current.vmds,
      voices: current.voices.filter((v) => v.id !== voiceId),
    });
  }
}
