// Export / import of AI analysis reports (JSON backup + printable PDF report).
import { Platform } from 'react-native';

import { getDocumentPicker, getFileSystem, getPrint, getSharing } from '@/lib/optionalNative';
import { type AnalysisReport, isReport, useAnalysis } from '@/store/analysis';

import { GRADE_COLOR, grade, METRIC_KEYS, METRIC_LABEL, modeById, POSTURE_TYPES } from './analyze';

const FORMAT = 'timera.ai-analysis';

export type TransferResult = { ok: true; message: string } | { ok: false; message: string };

const stamp = () => new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ JSON */
export async function exportReports(reports: AnalysisReport[]): Promise<TransferResult> {
  if (!reports.length) return { ok: false, message: 'No reports to export yet' };
  const json = JSON.stringify({ format: FORMAT, version: 1, exportedAt: Date.now(), reports }, null, 2);
  const name = reports.length === 1 ? `timera-analysis-${stamp()}-${reports[0].id}.json` : `timera-analysis-backup-${stamp()}.json`;

  if (Platform.OS === 'web') {
    downloadWeb(name, json, 'application/json');
    return { ok: true, message: `Exported ${reports.length} report${reports.length > 1 ? 's' : ''}` };
  }
  const fs = getFileSystem();
  const sharing = getSharing();
  if (!fs || !sharing) return { ok: false, message: 'Export needs the latest Timera app update' };
  try {
    const file = new fs.File(fs.Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(json);
    await sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export AI analysis', UTI: 'public.json' });
    return { ok: true, message: `Exported ${reports.length} report${reports.length > 1 ? 's' : ''}` };
  } catch {
    return { ok: false, message: 'Could not export the file' };
  }
}

/** Parses a backup (or a single report) and merges it into the saved reports. */
export function importJson(text: string): TransferResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, message: 'That file isn’t a Timera analysis backup' };
  }
  const obj = data as { format?: string; reports?: unknown[] };
  const list = Array.isArray(obj?.reports) ? obj.reports : isReport(data) ? [data] : Array.isArray(data) ? data : null;
  if (!list) return { ok: false, message: 'That file isn’t a Timera analysis backup' };
  const valid = list.filter(isReport);
  if (!valid.length) return { ok: false, message: 'No valid reports found in the file' };
  const added = useAnalysis.getState().importMany(valid);
  return added
    ? { ok: true, message: `Imported ${added} report${added > 1 ? 's' : ''}` }
    : { ok: true, message: 'All reports in that file are already saved' };
}

export async function importReports(): Promise<TransferResult | null> {
  if (Platform.OS === 'web') {
    const text = await pickFileWeb('.json,application/json');
    return text === null ? null : importJson(text);
  }
  const picker = getDocumentPicker();
  const fs = getFileSystem();
  if (!picker || !fs) return { ok: false, message: 'Import needs the latest Timera app update' };
  try {
    const res = await picker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.[0]) return null;
    const text = await new fs.File(res.assets[0].uri).text();
    return importJson(text);
  } catch {
    return { ok: false, message: 'Could not read that file' };
  }
}

/* ------------------------------------------------------------------- PDF */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function reportHtml(r: AnalysisReport, athlete: string) {
  const m = modeById(r.mode);
  const col = GRADE_COLOR[grade(r.score)];
  const date = new Date(r.createdAt).toLocaleString();
  const bars = r.metrics
    ? METRIC_KEYS.filter((k) => r.metrics?.[k] !== undefined)
        .map((k) => {
          const v = r.metrics![k]!;
          return `<div class="bar"><span>${METRIC_LABEL[k]}</span><div class="track"><i style="width:${v}%;background:${GRADE_COLOR[grade(v)]}"></i></div><b style="color:${GRADE_COLOR[grade(v)]}">${v}%</b></div>`;
        })
        .join('')
    : '';
  const reps = r.reps?.length
    ? `<h2>Reps</h2><div class="reps">${r.reps.map((x) => `<div class="rep"><div class="col" style="height:${Math.max(6, x.score)}%;background:${GRADE_COLOR[grade(x.score)]}"></div><small>${x.n}</small></div>`).join('')}</div>`
    : '';
  const list = (notes: AnalysisReport['insights']) =>
    notes.map((n) => `<li><span class="dot" style="background:${GRADE_COLOR[n.tone]}"></span>${esc(n.text)}</li>`).join('');
  const type = r.postureType ? `<div class="pill" style="color:${POSTURE_TYPES[r.postureType].color};border-color:${POSTURE_TYPES[r.postureType].color}">${POSTURE_TYPES[r.postureType].name}</div>` : '';
  const extra = r.reps ? `${r.reps.length} reps` : r.holdSec !== undefined ? `${r.holdSec}s strong hold` : r.view ? `${r.view} view` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#12131A;margin:0;padding:28px;background:#fff}
.head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #F0F1F5;padding-bottom:14px}
h1{margin:0;font-size:24px}h2{font-size:15px;margin:22px 0 10px;text-transform:uppercase;letter-spacing:1.2px;color:#5B5E6E}
.sub{color:#6B6E7E;font-size:12px}.brand{font-weight:800;font-style:italic;color:#FF5A36;font-size:18px}
.hero{display:flex;gap:22px;align-items:center;margin-top:18px}.ring{width:120px;height:120px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-direction:column;border:10px solid ${col}}
.ring b{font-size:36px}.ring small{color:#8A8D9C}.pill{display:inline-block;border:1.5px solid;border-radius:20px;padding:4px 12px;font-weight:600;font-size:13px;margin-top:6px}
.bar{display:flex;align-items:center;gap:10px;margin:7px 0;font-size:13px}.bar span{width:150px}.track{flex:1;height:8px;background:#EEF0F4;border-radius:5px;overflow:hidden}.track i{display:block;height:100%;border-radius:5px}.bar b{width:44px;text-align:right}
ul{list-style:none;padding:0;margin:0}li{display:flex;gap:10px;align-items:flex-start;margin:8px 0;font-size:13.5px;line-height:1.4}.dot{width:9px;height:9px;border-radius:50%;margin-top:5px;flex:none}
.reps{display:flex;align-items:flex-end;gap:5px;height:90px}.rep{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}.col{width:100%;border-radius:4px 4px 0 0}.rep small{font-size:10px;color:#8A8D9C}
.foot{margin-top:28px;border-top:1px solid #F0F1F5;padding-top:10px;font-size:11px;color:#9A9DAC}
</style></head><body>
<div class="head"><div><h1>${esc(m.name)}</h1><div class="sub">${esc(athlete || 'Athlete')} · ${esc(date)} · ${r.camera === 'demo' ? 'Demo simulation' : r.camera === 'front' ? 'Front camera' : 'Back camera'}</div></div><div class="brand">Timera</div></div>
<div class="hero"><div class="ring"><b>${r.score}</b><small>/100</small></div><div><div style="font-size:18px;font-weight:700">${r.score >= 85 ? 'Excellent' : r.score >= 70 ? 'Good — room to improve' : 'Needs work'}</div><div class="sub">${esc(extra)} · ${Math.round(r.durationSec)}s session</div>${type}</div></div>
${bars ? `<h2>Body alignment</h2>${bars}` : ''}${reps}
<h2>Key insights</h2><ul>${list(r.insights)}</ul>
<h2>AI recommendations</h2><ul>${list(r.recommendations)}</ul>
${r.note ? `<h2>Notes</h2><p style="font-size:13px">${esc(r.note)}</p>` : ''}
<div class="foot">Generated on-device by Timera AI Analysis. Camera-based estimates are for guidance only and are not a medical assessment.</div>
</body></html>`;
}

export async function exportPdf(r: AnalysisReport, athlete: string): Promise<TransferResult> {
  const html = reportHtml(r, athlete);
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) return { ok: false, message: 'Allow pop-ups to print the report' };
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
    return { ok: true, message: 'Report opened for printing / Save as PDF' };
  }
  const print = getPrint();
  const sharing = getSharing();
  if (!print || !sharing) return { ok: false, message: 'PDF export needs the latest Timera app update' };
  try {
    const { uri } = await print.printToFileAsync({ html });
    await sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Share analysis report', UTI: 'com.adobe.pdf' });
    return { ok: true, message: 'PDF report ready' };
  } catch {
    return { ok: false, message: 'Could not create the PDF' };
  }
}

/* ------------------------------------------------------------------- web */
function downloadWeb(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function pickFileWeb(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}
