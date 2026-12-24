/* Portfolio land-tax engine for the Sila officer site (revision 1.8; baseline against the bill since 2.0).
 * Input: data/parcel-tax.json (no names, no ID numbers; taxpayer keys are random codes).
 * 2569 figures come from the municipal roll. 2570 "current method" scales each parcel's 2569 tax by the
 * change in its own law-based tax when land prices move. 2570 "with fixes" adds, on top of that, only the
 * difference the selected fixes make to the law-based tax of each taxpayer's whole portfolio, so the
 * gap between the two 2570 figures is exactly the effect of the fixes and is never counted twice.
 * Law: Land and Building Tax Act 2562 s.35, 37, 38, 40, 41, 42 para 2; rates: Royal Decree 2564.
 * Revision 1.8.1: a building price change for the new appraisal round (buildingAdjPct, like appraisalAdjPct for land), and
 * titles joined by one building (bgrp) as a s.42 para 2 proxy: its effect is reported per title even when the fix is off.
 * Revision 1.9: owners from the 2563 PDS 3 list (assumed unchanged; codes not listed in json.taxpayers are individuals),
 * properties = adjoining parcels of one owner (grp), and two owner-based fixes: one main home per person (s.41) and no
 * personal reliefs for companies (s.40, s.41). A company title gets individual treatment in the baseline only where the
 * 2569 roll prints an exemption on it (ex = 1), because that is what the roll did; the fix removes it.
 */
(function (root) {
  'use strict';
  const RULES = () => (root.SilaTaxCalculator && root.SilaTaxCalculator.RULES) || null;
  /* `needsOwner` strategies need a taxpayer code on (most) titles; prepare() marks them unavailable otherwise. */
  const STRATEGIES = Object.freeze([
    {id: 'combine', needsOwner: true, label: ['รวมแปลงที่ติดกันของเจ้าของเดียวกันเป็นฐานเดียว', 'Combine adjoining parcels of one owner'],
      basis: ['ม.42 วรรคสอง · แปลงที่มีอาณาเขตติดต่อกันและเป็นของเจ้าของเดียวกัน รวมมูลค่าเป็นฐานเดียว (เครื่องนี้รวมภายในประเภทการใช้เดียวกัน เพราะอัตราแยกตามประเภท) · เจ้าของตามบัญชี ภ.ด.ส.3 ปี 2563 สมมติว่ายังไม่เปลี่ยน', 's.42 para 2 · adjoining parcels of the same owner form one base (combined here within each use type, since rates differ by use) · owners from the 2563 PDS 3 list, assumed unchanged']},
    {id: 'combineBuilding', label: ['รวมโฉนดที่อาคารหลังเดียวกันคร่อมเป็นฐานเดียว', 'Combine titles joined by one building'],
      basis: ['ม.42 วรรคสอง · โฉนดที่อาคารหลังเดียวกันคร่อม (หลังคาบนโฉนดที่สองอย่างน้อย 25% และ 20 ตร.ม. อาคารมีบ้านเลขที่ไม่เกินหนึ่งเลข และโฉนดที่สองไม่มีอาคารหลังอื่นตั้งอยู่) น่าจะเป็นที่ดินผืนเดียวกันที่ใช้ร่วมกัน เครื่องนี้สมมติว่าเป็นเจ้าของเดียวกันและรวมภายในประเภทการใช้เดียวกัน ต้องตรวจชื่อในโฉนดก่อนใช้', 's.42 para 2 · titles joined by one building (at least 25% and 20 m² of the roof on the second title, one house number at most, and no other building on the second title) are likely one plot used together; this assumes one owner and combines within each use type. Check the owner on the titles before use']},
    {id: 'agriShare', needsOwner: true, label: ['ยกเว้นเกษตร 50 ล้านบาทครั้งเดียวต่อคน', 'One 50 million farm allowance per person'],
      basis: ['ม.40 · ยกเว้นรวมไม่เกิน 50 ล้านบาทต่อบุคคลใน อปท. เดียว หักแปลงมูลค่าสูงสุดก่อนแล้วไล่ลงมา (แนวทาง สถ. 2569 ข้อ 10.1 (2)) · เจ้าของตามบัญชีปี 2563', 's.40 · at most 50 million per individual in one local authority; deducted from the highest-value parcel first (Department of Local Administration procedure 2569, item 10.1 (2)) · owners from the 2563 list']},
    {id: 'mainHomeOnce', needsOwner: true, label: ['บ้านหลังหลักได้ยกเว้นคนละหนึ่งแห่ง', 'One main home per person'],
      basis: ['ม.41 · ยกเว้นเฉพาะบ้านที่เจ้าของมีชื่อในทะเบียนบ้าน คนหนึ่งจึงมีบ้านหลังหลักได้แห่งเดียว (แปลงที่ติดกันนับเป็นแห่งเดียว) เจ้าของที่บัญชีให้สิทธิหลายแห่ง คงสิทธิแห่งที่บัญชีปี 2563 ระบุว่าหลังหลัก หรือแห่งที่มูลค่าสูงสุด แห่งอื่นเสียอัตราบ้านหลังอื่น ผลนี้จึงเป็นค่าต่ำสุด ต้องตรวจทะเบียนบ้านก่อนใช้', 's.41 · relief applies only to the house where the owner is registered, so one main home per person (adjoining parcels count as one); where the roll grants several, the one the 2563 list calls the main house, else the most valuable, keeps it and the rest pay the other-residence rate. A lower bound; check the house registration first']},
    {id: 'juristic', needsOwner: true, label: ['นิติบุคคลไม่ได้สิทธิยกเว้นของบุคคลธรรมดา', 'No personal reliefs for companies'],
      basis: ['ม.40 และ ม.41 · ยกเว้นเกษตร 50 ล้านบาทและบ้านหลังหลักให้เฉพาะบุคคลธรรมดา โฉนดที่เจ้าของในบัญชีปี 2563 เป็นนิติบุคคล (ไม่รวมส่วนราชการ ศาสนสถาน และมูลนิธิ) แต่บัญชีปี 2569 พิมพ์ส่วนยกเว้นไว้ คิดใหม่โดยไม่ยกเว้น', 's.40 and s.41 · the 50 million farm allowance and main-home relief are for individuals only; titles whose 2563 owner is a company (not government, religious or foundation) but carry a printed 2569 exemption are recomputed without it']},
    {id: 'mixedUse', label: ['แยกชั้นที่ค้าขายออกจากที่อยู่อาศัย', 'Split commercial floors from homes'],
      basis: ['ม.38 · สัดส่วนชั้นที่ใช้ค้าขายจากแบบสำรวจอาคาร เฉพาะโฉนดที่บัญชีบันทึกเป็นอยู่อาศัยโดยไม่มีส่วนใช้ประโยชน์อื่น', 's.38 · commercial floor share from the building survey, only for titles the roll records as residential with no other-use part']},
    {id: 'rented', label: ['บ้านที่ให้เช่าหรือผู้อื่นใช้ ไม่ได้สิทธิบ้านหลังหลัก', 'Rented houses lose main-home relief'],
      basis: ['ม.41 · แปลงที่ได้สิทธิบ้านหลังหลัก แต่หมุดสำรวจในแปลงระบุว่าให้เช่าหรือผู้อื่นทำประโยชน์ คิดว่าทั้งโฉนดเสียสิทธิ จึงเป็นค่าสูงสุด ถ้าให้เช่าบางส่วนภาษีจริงจะน้อยกว่า', 's.41 · main-home parcels where a survey point says rented or used by others; the whole title is assumed to lose relief, an upper bound if only part is rented']},
    {id: 'newBuildings', label: ['เพิ่มอาคารที่สำรวจพบแต่ยังไม่อยู่ในบัญชี', 'Add surveyed buildings missing from the roll'],
      basis: ['ม.35 · อาคารที่มีบ้านเลขที่จากหมุดสำรวจ แต่เลขนั้นไม่มีในบัญชีสิ่งปลูกสร้าง ใช้มูลค่าประมาณจากรูปหลังคา', 's.35 · buildings whose surveyed house number is absent from the building roll, valued from the roof outline']},
  ]);
  const OWNER_REASON = ['ยังคำนวณไม่ได้: ไม่มีเจ้าของรายโฉนดมากพอ (ต้องมีอย่างน้อยครึ่งหนึ่งของแปลง)', 'Not computable: too few titles have an owner (at least half are needed)'];
  // Owner kinds the company fix leaves alone: state, religious and foundation land follow their own exemptions (s.8).
  const EXEMPT_KINDS = new Set(['government', 'religious', 'foundation']);
  const USE_LABEL = {agri: ['เกษตร', 'Agriculture'], res: ['อยู่อาศัย', 'Residential'], other: ['อื่น ๆ (เช่น ค้าขาย)', 'Other (e.g. commercial)'], vacant: ['ว่างเปล่า', 'Vacant'], mixed: ['ใช้หลายประเภท', 'Mixed use']};

  function tiered(base, tiers) {
    let lower = 0, tax = 0;
    for (const [upper, rate] of tiers) {
      if (base <= lower) break;
      tax += (Math.min(base, upper) - lower) * rate;
      lower = upper;
    }
    return tax;
  }

  /* Expand a row into category parts {cat, value} where cat ∈ agri|main|resOther|other|vacant. */
  function parts(p, opts) {
    const value = (p.landValue == null ? 0 : p.landValue * opts.landFactor) + (opts.building ? (opts.building(p) || 0) : (p.bldValue || 0)) * (opts.bldFactor || 1);
    if (!(value > 0)) return [];
    let shares = p.shares ? {...p.shares} : {[p.use || 'other']: 1};
    // Only titles the roll records as residential with no 'other' part: an existing 'other' share already covers trade.
    if (opts.commercialShare && opts.commercialShare(p) > 0 && (shares.res || 0) > 0 && !((shares.other || 0) > 0)) {
      const s = Math.min(1, opts.commercialShare(p)) * shares.res;
      shares.res -= s; shares.other = (shares.other || 0) + s;
    }
    const main = p.mainHome && opts.mainHome(p);
    const out = [];
    for (const [cat, share] of Object.entries(shares)) {
      if (!(share > 0)) continue;
      const k = cat === 'res' ? (main ? 'main' : 'resOther') : cat;
      out.push({cat: k, value: value * share, parcel: p.id});
    }
    return out;
  }

  /* Law-based tax of one taxpayer's portfolio. Returns Map(parcelId -> tax). */
  function portfolioTax(rows, tp, opts) {
    const R = RULES();
    const T = R.tiers, EX = R.exemption, out = new Map();
    const company = tp.type === 'juristic' && !EXEMPT_KINDS.has(tp.kind);
    // Individual rules for individuals; for a company only where the roll printed an exemption and the fix is off.
    const indOf = p => !company || (!opts.juristic && p.ex === 1);
    const add = (id, v) => out.set(id, (out.get(id) || 0) + v);
    const allParts = rows.flatMap(p => { const ind = indOf(p); return parts(p, opts).map(x => ({...x, ind})); });
    for (const p of rows) out.set(p.id, 0);
    // One main home per person: keep the unit (property, or parcel) the 2563 list calls the main house, else the most valuable.
    if (opts.mainHomeOnce && !company && rows.length > 1) {
      const rowById = new Map(rows.map(p => [p.id, p]));
      const unitOf = p => p.grp != null ? 'g' + p.grp : 'p' + p.id;
      const units = new Map();
      for (const part of allParts) {
        if (part.cat !== 'main') continue;
        const p = rowById.get(part.parcel), u = unitOf(p), e = units.get(u) || {value: 0, m: false, first: p.id};
        e.value += part.value; e.m = e.m || p.h63 === 'm'; if (p.id < e.first) e.first = p.id; units.set(u, e);
      }
      if (units.size > 1) {
        const kept = [...units.entries()].sort((a, b) => (b[1].m - a[1].m) || (b[1].value - a[1].value) || (a[1].first < b[1].first ? -1 : 1))[0][0];
        for (const part of allParts) if (part.cat === 'main' && unitOf(rowById.get(part.parcel)) !== kept) part.cat = 'resOther';
      }
    }
    // Groups: with "combine", adjoining same-owner parcels form one base per category; otherwise each parcel stands alone.
    const groupOf = new Map();
    for (const p of rows) groupOf.set(p.id, opts.combine && p.grp != null ? 'g' + p.grp : opts.combineBuilding && p.bgrp != null ? 'b' + p.bgrp : 'p' + p.id);
    const buckets = new Map();
    for (const part of allParts) {
      const key = groupOf.get(part.parcel) + '|' + part.cat + '|' + (part.ind ? 'i' : 'j');
      if (!buckets.has(key)) buckets.set(key, {cat: part.cat, ind: part.ind, parts: [], total: 0});
      const b = buckets.get(key); b.parts.push(part); b.total += part.value;
    }
    // Farm allowance: one 50M per individual across the portfolio (highest-value base first) or, without the fix, 50M per base.
    const agri = [...buckets.values()].filter(b => b.cat === 'agri').sort((a, b) => b.total - a.total);
    let allowance = EX.agricultureIndividual;
    for (const b of agri) {
      let ex;
      if (!b.ind) ex = 0;
      else if (opts.agriShare) { ex = Math.min(allowance, b.total); allowance -= ex; }
      else ex = Math.min(EX.agricultureIndividual, b.total);
      b.taxable = Math.max(0, b.total - ex);
    }
    for (const b of buckets.values()) {
      let tax = 0;
      if (b.cat === 'agri') tax = tiered(b.taxable, T.agriculture);
      else if (b.cat === 'main') tax = b.ind ? tiered(Math.max(0, b.total - EX.mainLandAndHouse), T.mainLandAndHouse) : tiered(b.total, T.residentialOther);
      else if (b.cat === 'resOther') tax = tiered(b.total, T.residentialOther);
      else tax = tiered(b.total, T.other);  // other and vacant use the same tiers (no vacancy escalation without proof of years)
      for (const part of b.parts) add(part.parcel, b.total > 0 ? tax * part.value / b.total : 0);
    }
    return out;
  }

  function prepare(json) {
    if (!json || json.schema !== 'sila-parcel-tax-1' || !Array.isArray(json.parcels)) throw new Error('Unexpected parcel tax file');
    const f = json.fields, idx = Object.fromEntries(f.map((k, i) => [k, i]));
    const parcels = json.parcels.map(r => ({
      id: r[idx.id], v: r[idx.v] ?? null, price: r[idx.price] ?? null, sqwa: r[idx.sqwa] ?? null, landValue: r[idx.landValue] ?? null,
      use: r[idx.use] ?? null, shares: r[idx.shares] ?? null, mainHome: !!r[idx.mainHome], bldValue: r[idx.bldValue] ?? null,
      tp: r[idx.tp] ?? null, tax69: r[idx.tax69] ?? null, grp: r[idx.grp] ?? null,
      rented: !!r[idx.rented], comShare: r[idx.comShare] ?? 0, surveyBld: r[idx.surveyBld] ?? null,
      link: idx.link != null ? r[idx.link] ?? null : null, rollBld: idx.rollBld != null ? r[idx.rollBld] ?? null : null, missBld: idx.missBld != null ? r[idx.missBld] ?? 0 : 0,
      bgrp: idx.bgrp != null ? r[idx.bgrp] ?? null : null, code: idx.code != null ? r[idx.code] ?? null : null,
      own: idx.own != null ? r[idx.own] ?? null : null, h63: idx.h63 != null ? r[idx.h63] ?? null : null, ex: idx.ex != null ? r[idx.ex] ?? null : null,
    }));
    // Properties: adjoining parcels of one owner (index + 1 = grp), including parcels not matched to the roll.
    const properties = new Map((json.properties || []).map((ids, i) => [i + 1, ids]));
    const propertyOf = new Map();
    for (const [g, ids] of properties) for (const id of ids) propertyOf.set(id, g);
    // Titles joined by one building (index + 1 = bgrp); lists also titles that are not on the roll, with their map codes.
    const buildingGroups = new Map((json.buildingGroups || []).map((ids, i) => [i + 1, ids]));
    const codes = new Map(parcels.filter(p => p.code).map(p => [p.id, p.code]));
    (json.buildingGroupCodes || []).forEach((list, i) => (json.buildingGroups?.[i] || []).forEach((id, k) => { if (list?.[k] && !codes.has(id)) codes.set(id, list[k]); }));
    for (const p of parcels) p.useLabel = p.use ? USE_LABEL[p.use] : null;
    const byId = new Map(parcels.map(p => [p.id, p]));
    const taxpayers = new Map();
    for (const [key, t] of Object.entries(json.taxpayers || {})) {
      // Payment status: from the amount paid when known, otherwise from the debtor list (debt equal to the assessment = unpaid).
      let status = 'unknown';
      if (t.assessed69 != null && t.assessed69 <= 0) status = 'none';
      else if (t.assessed69 != null && t.paid69 != null) status = t.paid69 >= t.assessed69 - 1 ? 'paid' : t.paid69 > 0 ? 'partial' : 'unpaid';
      else if (t.assessed69 != null && t.debt69 != null && t.debt69 > 0) status = t.debt69 >= t.assessed69 - 1 ? 'unpaid' : 'partial';
      taxpayers.set(key, {key, type: t.type || null, kind: t.kind || null, src: t.src || null, assessed69: t.assessed69 ?? null, paid69: t.paid69 ?? null, debt69: t.debt69 ?? null, status69: status, parcels: [],
        roll: {land: t.land ?? null, bld: t.bld ?? null, condo: t.condo ?? null, condoValue: t.condoValue ?? null}});
    }
    // Owners from the 2563 list that the file does not list are individuals (only companies and debtor-linked taxpayers are listed).
    if (json.properties) for (const p of parcels) if (p.tp && !taxpayers.has(p.tp))
      taxpayers.set(p.tp, {key: p.tp, type: 'individual', kind: null, src: '2563', assessed69: null, paid69: null, debt69: null, status69: 'unknown', parcels: [], roll: {land: null, bld: null, condo: null, condoValue: null}});
    for (const p of parcels) if (p.tp && taxpayers.has(p.tp)) taxpayers.get(p.tp).parcels.push(p.id);
    const priced = parcels.filter(p => p.price != null).map(p => p.price).sort((a, b) => a - b);
    const summary = {...(json.summary || {}), pricedParcels: priced.length, medianPrice: priced.length ? priced[Math.floor(priced.length / 2)] : null};
    const keyedShare = parcels.length ? parcels.filter(p => p.tp && taxpayers.has(p.tp)).length / parcels.length : 0;
    const availability = Object.fromEntries(STRATEGIES.map(st => [st.id, !st.needsOwner || keyedShare >= 0.5]));
    if (!buildingGroups.size) availability.combineBuilding = false;
    return {parcels, byId, taxpayers, summary, keyedShare, availability, buildingGroups, properties, propertyOf, codes, meta: {asOf: json.asOf, taxYear: json.taxYear}};
  }

  /* Vacancy inferred from the 2569 roll (s.43): the roll bills vacant land at the base rate plus 0.3% per three completed years
     beyond the first three. 0.6% means the land has been vacant 4-6 years (started in 2564-2566); 0.9% means 7-9 years.
     Returns null unless the parcel is vacant land with a positive law-based tax. Years are Buddhist Era. */
  function vacancyFromRoll(p, billed, law69) {
    if (!p || (p.use !== 'vacant' && !(p.shares && p.shares.vacant === 1)) || !(law69 > 0) || billed == null) return null;
    const R = RULES(), stepRate = R.vacantStepRate, span = R.vacantStepYears, baseRate = R.tiers.other[0][1];
    const r = billed / law69, steps = Math.round((r - 1) * baseRate / stepRate);
    if (!(Math.abs(r - 1 - steps * stepRate / baseRate) < 0.02) || steps < 0) return null;
    const year = 2569;
    // steps completed = floor((years - 1) / span) when years > span, so years in [steps*span + 1, (steps+1)*span] (steps >= 1), else 1..span.
    const yearsMin = steps === 0 ? 1 : steps * span + 1, yearsMax = (steps + 1) * span;
    return {rate: baseRate + steps * stepRate, steps, yearsMin, yearsMax,
      startLatest: year - yearsMin + 1, startEarliest: year - yearsMax + 1,
      nextRate: Math.min(R.vacantRateCap, baseRate + (steps + 1) * stepRate),
      nextStepEarliest: year + (yearsMax >= (steps + 1) * span ? 1 : (steps + 1) * span + 1 - yearsMax),
      nextStepLatest: year + (steps + 1) * span + 1 - yearsMin};
  }

  /* Revision 2.0: the baseline is what the 2569 roll billed on each title. 2570 "current method" scales that bill by the
     title's own law-based price change; 2570 "with fixes" is the larger of that and the law-based tax with the selected fixes,
     so the gain of a title is always measured against what it was billed, never against the engine's own reconstruction.
     Where the roll already bills more than the reconstruction (vacant land at an escalated rate, reliefs the engine cannot see),
     nothing is added. The gain of a title is allocated to the fixes that raise it and, for the remainder, to "roll below the
     law-based figure" (rollBelow), which is a check item rather than a proposal. */
  const AUDIT = Object.freeze({id: 'rollBelow', label: ['บัญชีเรียกเก็บต่ำกว่าที่คำนวณจากข้อมูลเดียวกัน (ต้องตรวจ)', 'Roll bills less than the law-based figure from the same data (check)'],
    basis: ['ไม่ใช่ข้อเสนอ: ภาษีตามกฎหมายที่คำนวณจากราคา เนื้อที่ และการใช้ในบัญชีเดียวกัน สูงกว่าที่เรียกเก็บปี 2569 อาจเป็นข้อมูลอาคารหรือเนื้อที่ที่ต่างกัน ข้อยกเว้นเฉพาะราย หรือการเรียกเก็บผิด ต้องตรวจทีละโฉนด', 'Not a proposal: the law-based tax from the same price, area and use is above the 2569 bill. Could be a building or area difference, a case-specific relief or a billing error; check title by title']});

  function run(model, options = {}) {
    if (!RULES()) throw new Error('Load tax-calculator.js before tax-engine.js');
    const asked = options.strategies instanceof Set ? options.strategies : new Set(options.strategies || []);
    const strategies = new Set([...asked].filter(id => model.availability ? model.availability[id] !== false : true));
    const f = 1 + (Number(options.appraisalAdjPct) || 0) / 100, bf = 1 + (Number(options.buildingAdjPct) || 0) / 100;
    const baseOpts = (factor, set, bfactor = 1) => ({
      landFactor: factor, bldFactor: bfactor,
      combineBuilding: set.has('combineBuilding'),
      combine: set.has('combine'),
      agriShare: set.has('agriShare'),
      mainHomeOnce: set.has('mainHomeOnce'),
      juristic: set.has('juristic'),
      mainHome: p => !(set.has('rented') && p.rented),
      commercialShare: set.has('mixedUse') ? (p => p.comShare || 0) : null,
      building: set.has('newBuildings') ? (p => (p.bldValue || 0) + (p.surveyBld > 0 ? p.surveyBld : 0)) : null,
    });
    const byParcel = new Map(), byTaxpayer = new Map(), byVillage = new Map(), byGroup = new Map(), byProperty = new Map();
    const totals = {assessed69: 0, collected69: 0, law69: 0, old70: 0, new70: 0, gain: 0, rollBelow69: 0, rollAbove69: 0, parcels69: 0, parcelsGain: 0, parcelsRollAbove: 0};
    const stratDelta = new Map([...STRATEGIES, AUDIT].map(s => [s.id, {delta: 0, alloc: 0, parcels: 0}]));
    // Parcels without a taxpayer stand alone (their own one-title portfolio, type unknown -> treated as individual).
    const groups = new Map(), solo = {type: null, assessed69: null, paid69: null, debt69: null, status69: 'unknown'};
    // Titles joined by one building share a portfolio (it only matters when that fix is on; each title still stands alone otherwise).
    for (const p of model.parcels) {
      const key = p.tp && model.taxpayers.has(p.tp) ? p.tp : p.bgrp != null ? 'bgrp:' + p.bgrp : 'parcel:' + p.id;
      if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p);
    }
    const potentialCombine = model.availability?.combineBuilding !== false;
    // Options are the same for every portfolio: build them once. With unchanged prices the 2570 law table equals 2569's.
    const NONE = new Set(), same70 = f === 1 && bf === 1;
    const oLaw69 = baseOpts(1, NONE), oLaw70 = same70 ? oLaw69 : baseOpts(f, NONE, bf), oFixed = baseOpts(f, strategies, bf);
    const oSingle = new Map(STRATEGIES.filter(s => strategies.has(s.id)).map(s => [s.id, baseOpts(f, new Set([s.id]), bf)]));
    const oCombine = baseOpts(f, new Set(['combineBuilding']), bf);
    for (const [key, rows] of groups) {
      const tp = model.taxpayers.get(key) || solo;
      const law69 = portfolioTax(rows, tp, oLaw69);
      const law70 = same70 ? law69 : portfolioTax(rows, tp, oLaw70);
      const fixed70 = strategies.size ? portfolioTax(rows, tp, oFixed) : law70;
      // Every fix can only raise a law-based tax, so when all fixes together change nothing, no single fix does: skip them.
      let changed = false;
      for (const p of rows) if (Math.abs((fixed70.get(p.id) || 0) - (law70.get(p.id) || 0)) >= 0.5) { changed = true; break; }
      const single = new Map();
      if (changed) for (const [id, o] of oSingle) single.set(id, portfolioTax(rows, tp, o));
      // What combining titles joined by one building would change, shown on building and parcel cards even when the fix is off.
      const joined = potentialCombine && rows.length > 1 && rows.some(p => p.bgrp != null);
      const combine = joined ? (single.get('combineBuilding') || portfolioTax(rows, tp, oCombine)) : null;
      const ratioPaid = !(tp.assessed69 > 0) ? null : tp.paid69 != null ? Math.min(1, tp.paid69 / tp.assessed69)
        : tp.debt69 != null && tp.debt69 > 0 ? Math.max(0, Math.min(1, (tp.assessed69 - tp.debt69) / tp.assessed69)) : null;
      const agg = {assessed69: 0, collected69: 0, old70: 0, new70: 0, gain: 0};
      for (const p of rows) {
        const assessed = p.tax69;
        const base69 = law69.get(p.id) || 0, base70 = law70.get(p.id) || 0, fix70 = fixed70.get(p.id) || 0;
        let old70 = null;
        if (assessed != null) old70 = base69 > 0 ? assessed * base70 / base69 : assessed + Math.max(0, base70 - base69);
        // 2570 with fixes: never below the scaled bill; the gain is what the fixes add above the bill, not above the reconstruction.
        const new70 = old70 == null ? null : Math.max(old70, fix70);
        const gain = old70 == null ? null : new70 - old70;
        const effect = fix70 - base70;                       // what the fixes add to the law-based figure
        const lawGap69 = assessed == null ? null : base69 - assessed;   // positive: roll below the reconstruction
        const collected = assessed == null ? null : ratioPaid == null ? (tp.status69 === 'none' ? 0 : null) : assessed * ratioPaid;
        const reasons = [], alloc = new Map();
        // Single-fix deltas (law-based) for attribution; allocation keeps the per-title gain measured against the bill.
        const deltas = [];
        for (const s of STRATEGIES) {
          if (!single.has(s.id)) continue;
          const d = (single.get(s.id).get(p.id) || 0) - base70;
          if (Math.abs(d) >= 0.5 && assessed != null) { reasons.push(s.label); const sd = stratDelta.get(s.id); sd.delta += d; sd.parcels++; if (d > 0) deltas.push([s.id, d]); }
        }
        if (gain != null && gain >= 0.5) {
          // The part of the gain the fixes explain (at most their own effect); the rest is the roll sitting below the law-based figure.
          const fixPart = Math.min(gain, Math.max(0, effect)), audit = gain - fixPart, sum = deltas.reduce((a, [, d]) => a + d, 0);
          for (const [id, d] of deltas) { const a = sum > 0 ? fixPart * d / sum : 0; if (a >= 0.5) { alloc.set(id, a); stratDelta.get(id).alloc += a; } }
          if (audit >= 0.5) { alloc.set(AUDIT.id, audit); const sd = stratDelta.get(AUDIT.id); sd.delta += audit; sd.alloc += audit; sd.parcels++; reasons.push(AUDIT.label); }
        }
        let dominant = null, best = 0;
        for (const [id, a] of alloc) if (a > best) { best = a; dominant = id; }
        // A title with no 2569 tax has nothing due of its own, even when its owner is on the debtor list for other items.
        const status69 = assessed === 0 && (tp.status69 === 'unpaid' || tp.status69 === 'partial') ? 'none' : tp.status69;
        const combineEffect = combine ? (combine.get(p.id) || 0) - base70 : 0;
        const rollAbove = assessed != null && old70 != null ? Math.max(0, old70 - fix70) : 0;
        const row = {assessed69: assessed, collected69: collected, status69, law69: base69, old70, new70, gain, effect, lawGap69, rollAbove,
          delta: new70 == null || assessed == null ? null : new70 - assessed, reasons, alloc, dominant, combineEffect,
          vacancy: vacancyFromRoll(p, assessed, base69)};
        byParcel.set(p.id, row);
        if (p.bgrp != null) {
          if (!byGroup.has(p.bgrp)) byGroup.set(p.bgrp, {assessed69: 0, old70: 0, new70: 0, combined70: 0, onRoll: 0, taxed: 0});
          const g = byGroup.get(p.bgrp); g.onRoll++;
          if (assessed != null) { g.taxed++; g.assessed69 += assessed; }
          if (old70 != null) { g.old70 += old70; g.combined70 += Math.max(old70, old70 + combineEffect); }
          if (new70 != null) g.new70 += new70;
        }
        if (assessed != null) { agg.assessed69 += assessed; totals.assessed69 += assessed; totals.parcels69++; totals.law69 += base69;
          if (lawGap69 > 0) totals.rollBelow69 += lawGap69; else if (lawGap69 < 0) totals.rollAbove69 += -lawGap69; }
        if (collected != null) { agg.collected69 += collected; totals.collected69 += collected; }
        if (old70 != null) { agg.old70 += old70; totals.old70 += old70; }
        if (new70 != null) { agg.new70 += new70; totals.new70 += new70; agg.gain += gain; totals.gain += gain; if (gain >= 0.5) totals.parcelsGain++; if (rollAbove >= 0.5) totals.parcelsRollAbove++; }
        // Property: adjoining parcels of one owner (grp), or a single owned parcel. Sums only parcels with a 2569 tax.
        if (p.tp) {
          const pk = p.grp != null ? 'g' + p.grp : 'p' + p.id;
          if (!byProperty.has(pk)) byProperty.set(pk, {key: pk, tp: p.tp, parcels: [], taxed: 0, assessed69: 0, old70: 0, new70: 0, gain: 0, reasons: new Map()});
          const e = byProperty.get(pk); e.parcels.push(p.id);
          if (assessed != null && old70 != null && new70 != null) { e.taxed++; e.assessed69 += assessed; e.old70 += old70; e.new70 += new70; e.gain += gain; }
          for (const [id, a] of alloc) e.reasons.set(id, (e.reasons.get(id) || 0) + a);
        }
        if (p.v) {
          if (!byVillage.has(p.v)) byVillage.set(p.v, {assessed69: 0, old70: 0, new70: 0, gain: 0});
          const vv = byVillage.get(p.v);
          vv.assessed69 += assessed || 0; vv.old70 += old70 || 0; vv.new70 += new70 || 0; vv.gain += gain || 0;
        }
      }
      if (model.taxpayers.has(key)) byTaxpayer.set(key, agg);
    }
    // byStrategy: `delta` is the law-based effect of each fix alone (as in 1.9), `alloc` the part of the gain against the bill
    // allocated to it, `parcels` the titles it touches. The audit item carries only an allocation.
    const byStrategy = [...STRATEGIES.filter(s => strategies.has(s.id)), AUDIT].map(s => ({id: s.id, label: s.label, basis: s.basis, ...stratDelta.get(s.id)}));
    return {byParcel, byTaxpayer, byVillage, byGroup, byProperty, byStrategy, totals, factor: f, buildingFactor: bf};
  }

  /* Revision 2.0 work lists. agriWatch: parcels the roll records as farmland whose land value is high enough that the vacant-land
     rate (s.43 base, no relief) would be material; `ifVacant` is the law-based tax if the land were vacant, `potential` what that
     adds over the 2569 bill. Signals are hints for a site check, not findings. */
  function agriWatch(model, result, minValue = 5e6) {
    const R = RULES(), T = R.tiers, out = [];
    for (const p of model.parcels) {
      const agriShare = p.use === 'agri' ? 1 : p.shares && p.shares.agri > 0 ? p.shares.agri : 0;
      if (!agriShare || !(p.landValue >= minValue)) continue;
      const value = p.landValue * agriShare, row = result ? result.byParcel.get(p.id) : null;
      const billed = p.tax69, ifVacant = tiered(value, T.other), tp = model.taxpayers.get(p.tp) || null;
      const potential = billed == null ? null : Math.max(0, ifVacant - billed);
      out.push({id: p.id, code: p.code || null, v: p.v, tp: p.tp || null, ownerType: tp ? tp.type : null, landValue: p.landValue, sqwa: p.sqwa, price: p.price, agriShare, billed69: billed, ifVacant, potential,
        buildingsOnTitle: (p.bldValue || 0) > 0, surveyBuilding: (p.surveyBld || 0) > 0, mainHome: !!p.mainHome, gain: row ? row.gain : null});
    }
    out.sort((a, b) => (b.potential ?? -1) - (a.potential ?? -1) || b.landValue - a.landValue);
    return out;
  }

  /* ownerRanking: every taxpayer code with its titles, land and (roll-linked) building value, 2569 bill, 2570 figures and gain,
     largest total value first. Building value is known only for buildings the roll links to a title; the rest is counted as
     unknown, not zero. */
  function ownerRanking(model, result) {
    const owners = new Map();
    for (const p of model.parcels) {
      if (!p.tp) continue;
      if (!owners.has(p.tp)) { const t = model.taxpayers.get(p.tp); owners.set(p.tp, {code: p.tp, type: t ? t.type : null, kind: t ? t.kind : null, src: t ? t.src : null, status69: t ? t.status69 : 'unknown', parcels: [], landValue: 0, bldValue: 0, bldKnown: 0, value: 0, assessed69: 0, old70: 0, new70: 0, gain: 0, taxed: 0, uses: {}, villages: new Set(), properties: new Set()}); }
      const o = owners.get(p.tp), row = result ? result.byParcel.get(p.id) : null;
      o.parcels.push(p.id); o.landValue += p.landValue || 0; if (p.bldValue > 0) { o.bldValue += p.bldValue; o.bldKnown++; }
      o.value = o.landValue + o.bldValue;
      if (row && row.assessed69 != null) { o.taxed++; o.assessed69 += row.assessed69; if (row.old70 != null) o.old70 += row.old70; if (row.new70 != null) { o.new70 += row.new70; o.gain += row.gain; } }
      if (p.use) o.uses[p.use] = (o.uses[p.use] || 0) + 1;
      if (p.v) o.villages.add(p.v);
      if (p.grp != null) o.properties.add(p.grp);
    }
    const list = [...owners.values()];
    for (const o of list) { o.villages = [...o.villages]; o.properties = o.properties.size; }
    list.sort((a, b) => b.value - a.value || b.parcels.length - a.parcels.length || (a.code < b.code ? -1 : 1));
    list.forEach((o, i) => { o.rank = i + 1; });
    return list;
  }

  const api = Object.freeze({STRATEGIES, AUDIT, OWNER_REASON, USE_LABEL, EXEMPT_KINDS, prepare, run, agriWatch, ownerRanking, vacancyFromRoll, _test: {tiered, portfolioTax, parts}, version: '2.0.0'});
  root.SilaTaxEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
