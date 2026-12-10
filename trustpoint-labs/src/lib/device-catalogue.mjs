import { deviceCategory } from "./device-insights.mjs";
// Build-time renderer for the standalone JSON catalogue. No browser dependency.
const hiddenStatuses = new Set(['unknown', 'not_available']);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const publicUrl = value => {
  try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? esc(u.href) : null; }
  catch { return null; }
};
const list = (items) => items?.length ? `<ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '';
const subsection = (title, items) => items?.length ? `<div class="compat-detail-block"><h4>${esc(title)}</h4>${list(items)}</div>` : '';
const evidenceLabels = {vendor_documented:'Vendor documented',vendor_documented_plus_platform_inference:'Vendor documentation + platform inference',platform_inference:'Platform inference',inventory_only:'No supporting documentation recorded',unknown:'Evidence not established'};
const capabilityText = (c, data) => `${data.methods[c.method]} · ${data.statuses[c.status]}`;
export const positiveCapabilities = scope => scope.capabilities.filter(c => !hiddenStatuses.has(c.status));
export const catalogueStats = data => ({records:data.records.length,vendors:new Set(data.records.map(r=>r.vendorId)).size,scopes:data.records.reduce((n,r)=>n+r.scopes.length,0),tested:data.records.filter(r=>r.scopes.some(s=>s.trustpoint.tested===true)).length});
export function renderCatalogue(data) {
  return data.records.map(record => {
    const title = record.models.length ? record.models.join(' · ') : record.family;
    const commonSearch = [record.vendor,record.family,...record.models,record.deviceType,deviceCategory(record),...record.hardwareRevisions].join(' ');
    const scopes = record.scopes.map(scope => {
      const caps = positiveCapabilities(scope);
      const search = [commonSearch,...scope.versions,...scope.certificatePurposes,...scope.prerequisites,...caps.map(c=>capabilityText(c,data)),...caps.flatMap(c=>c.details),...scope.evidence.notes].join(' ');
      const sources = scope.evidence.sources.length ? `<ol class="compat-source-list">${scope.evidence.sources.map(s=>{
        const url = publicUrl(s.url);
        return `<li>${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(s.title)} <span aria-hidden="true">↗</span></a>` : `<span>${esc(s.title)} (temporary link omitted)</span>`}${s.note ? `<p>${esc(s.note)}</p>` : ''}</li>`;
      }).join('')}</ol>` : '<p>No source is recorded for this scope.</p>';
      const capDetails = caps.filter(c=>c.details.length).map(c=>`<div class="compat-detail-block"><h4>${esc(capabilityText(c,data))}</h4>${list(c.details)}</div>`).join('');
      const algorithms = scope.keyAlgorithms;
      const algorithmDetails = algorithms ? `<div class="compat-detail-block"><h4>Certificate key algorithm evidence</h4><p>${esc(algorithms.status)}. Examples and trust-anchor evidence do not establish endpoint identity key support.</p>${(algorithms.algorithms??[]).map(a=>`<p><strong>${esc(a.family)}</strong> — ${esc(a.parameters?.join(', ')||'Parameters not established')}</p><ul>${(a.evidence??[]).map(e=>`<li>${publicUrl(e.url)?`<a href="${publicUrl(e.url)}" target="_blank" rel="noopener noreferrer">Source</a> · `:''}${esc(e.evidenceType??'Evidence type not specified')} — ${esc(e.note)}</li>`).join('')}</ul>`).join('')}${list(algorithms.notes)}</div>` : '';
      const methods = caps.map(c=>`${c.method}:${c.status}`).join(' ');
      return `<details class="compat-scope" data-scope data-search="${esc(search)}" data-methods="${esc(methods)}">
        <summary><div class="compat-scope-head"><span class="compat-version">${esc(scope.versions.join(' · ') || 'Version not established')}</span><span class="compat-evidence">${esc(evidenceLabels[scope.evidence.status] || evidenceLabels.unknown)}</span></div>
          <p class="compat-evidence">Trustpoint interoperability: ${scope.trustpoint?.tested===true?'Test recorded; see limitations':'Not tested / not established'}</p><div class="compat-methods">${caps.length ? caps.map(c=>`<span class="compat-chip" data-chip="${esc(c.method)}" data-status="${esc(c.status)}">${esc(data.methods[c.method])}<small>${esc(data.statuses[c.status])}</small></span>`).join('') : '<span class="compat-no-method">No applicable interface established for this scope</span>'}</div>
          <div class="compat-scope-foot"><span>${scope.evidence.sources.length} source reference${scope.evidence.sources.length===1?'':'s'} · Details <span class="compat-caret" aria-hidden="true">+</span></span></div>
        </summary>
        <div class="compat-details">
          ${subsection('Certificate purposes',scope.certificatePurposes)}
          ${!scope.certificatePurposes.length ? '<p>Certificate purpose is not separately recorded for this scope; consult the cited documentation.</p>' : ''}
          ${subsection('Prerequisites',scope.prerequisites)}${capDetails}${algorithmDetails}
          ${subsection('Evidence notes',scope.evidence.notes)}${subsection('Trustpoint limitations',scope.trustpoint?.limitations)}
          <div class="compat-detail-block"><h4>Sources</h4>${sources}</div>
        </div>
      </details>`;
    }).join('');
    return `<article class="compat-record" data-record data-vendor="${esc(record.vendorId)}" data-type="${esc(record.deviceType)}" data-category="${esc(deviceCategory(record))}"><div class="compat-record-info"><span class="compat-vendor">${esc(record.vendor)}</span><h3>${esc(title)}</h3>${record.family!==title ? `<p>${esc(record.family)}</p>`:''}<span class="compat-type">${esc(record.deviceType)}</span>${record.hardwareRevisions.some(v=>v!=='unspecified')?`<p class="compat-hw">Recorded hardware scope: ${esc(record.hardwareRevisions.join(', '))}</p>`:''}</div><div class="compat-scopes">${scopes}</div></article>`;
  }).join('');
}
