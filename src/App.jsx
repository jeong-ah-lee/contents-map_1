\
import React, { useEffect, useMemo, useRef, useState } from "react";

// --- Utilities --------------------------------------------------------------
const uid = () => Math.random().toString(36).slice(2, 10);
const nowISO = () => new Date().toISOString().slice(0, 10);

const DEFAULT_FACETS = [
  { key: "business", label: "사업" },
  { key: "topic", label: "주제" },
  { key: "audience", label: "대상" },
  { key: "format", label: "형식" },
  { key: "status", label: "상태" },
];

const DEFAULT_TAXONOMY = {
  business: ["K-12", "College", "기업교육", "공공"],
  topic: ["AI", "파이썬", "디지털리터러시", "진로", "융합"],
  audience: ["초등", "중등", "고등", "교사", "학부모", "성인"],
  format: ["수업안", "워크숍", "강의", "코스웨어", "캠프"],
  status: ["아이디어", "프로토타입", "운영중", "보류"],
};

const SAMPLE_ITEMS = [
  {
    id: uid(),
    title: "바이브코딩 입문",
    description: "AI와 함께 문제를 푸는 프롬프트/코드 해석 중심 수업",
    business: "K-12",
    topic: "AI",
    audience: "중등",
    format: "수업안",
    status: "운영중",
    tags: ["LearnX", "프롬프트"],
    owner: "콘텐츠개발팀",
    lastUpdated: nowISO(),
  },
  {
    id: uid(),
    title: "디지털 역량 어드벤처(대학)",
    description: "3학년 대상 디지털 리터러시 집중 과정",
    business: "College",
    topic: "디지털리터러시",
    audience: "성인",
    format: "코스웨어",
    status: "운영중",
    tags: ["평가", "루브릭"],
    owner: "대학사업팀",
    lastUpdated: nowISO(),
  },
  {
    id: uid(),
    title: "AI 메이커 캠프",
    description: "이미지/음성 생성형 AI 융합 메이킹",
    business: "K-12",
    topic: "융합",
    audience: "고등",
    format: "캠프",
    status: "프로토타입",
    tags: ["생성형AI"],
    owner: "미래사업팀",
    lastUpdated: nowISO(),
  },
];

// --- Storage ---------------------------------------------------------------
const STORAGE_KEY = "content-catalog-v1";
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

// --- Indexing --------------------------------------------------------------
function buildIndex(items, taxonomy, facets) {
  const index = {};
  facets.forEach((f) => (index[f.key] = {}));
  items.forEach((it) => {
    facets.forEach((f) => {
      const v = it[f.key];
      if (!v) return;
      index[f.key][v] = (index[f.key][v] || 0) + 1;
    });
    // tags index
    if (it.tags?.length) {
      index.tags = index.tags || {};
      it.tags.forEach((t) => (index.tags[t] = (index.tags[t] || 0) + 1));
    }
  });
  // ensure taxonomy values appear with 0 when empty
  Object.entries(taxonomy).forEach(([k, arr]) => {
    index[k] = index[k] || {};
    arr.forEach((v) => (index[k][v] = index[k][v] || 0));
  });
  return index;
}

function applyFilters(items, q, filters) {
  const text = q.trim().toLowerCase();
  return items.filter((it) => {
    if (text) {
      const blob = [
        it.title,
        it.description,
        it.owner,
        it.tags?.join(" ") || "",
        DEFAULT_FACETS.map((f) => it[f.key]).join(" ")
      ]
        .join(" ")
        .toLowerCase();
      if (!blob.includes(text)) return false;
    }
    for (const [k, set] of Object.entries(filters)) {
      if (!set || set.size === 0) continue;
      if (k === "tags") {
        const has = (it.tags || []).some((t) => set.has(t));
        if (!has) return false;
      } else if (!set.has(it[k])) return false;
    }
    return true;
  });
}

// --- UI Primitives ---------------------------------------------------------
const Chip = ({ active, children, onClick, count }) => (
  <button
    onClick={onClick}
    className={
      `px-2 py-1 rounded-full border text-sm mr-2 mb-2 ` +
      (active ? "bg-black text-white border-black" : "hover:bg-gray-100")
    }
    title={count !== undefined ? `${count}` : undefined}
  >
    <span className="align-middle">{children}</span>
    {count !== undefined && (
      <span className={"ml-1 text-xs opacity-70"}>({count})</span>
    )}
  </button>
);

const Modal = ({ open, onClose, children, title, wide }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-xl w-full ${wide ? "max-w-5xl" : "max-w-2xl"} mx-4`}>
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button className="px-2 py-1 text-sm" onClick={onClose}>닫기</button>
        </div>
        <div className="p-4 max-h-[72vh] overflow-auto">{children}</div>
      </div>
    </div>
  );
};

// --- Main App --------------------------------------------------------------
export default function ContentCatalogApp() {
  const loaded = loadState();
  const [items, setItems] = useState(loaded?.items || SAMPLE_ITEMS);
  const [taxonomy, setTaxonomy] = useState(loaded?.taxonomy || DEFAULT_TAXONOMY);
  const [facets, setFacets] = useState(loaded?.facets || DEFAULT_FACETS);
  const [views, setViews] = useState(loaded?.views || []); // saved filters
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [editItem, setEditItem] = useState(null);
  const [taxoOpen, setTaxoOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [shareMode, setShareMode] = useState(false);

  useEffect(() => {
    saveState({ items, taxonomy, facets, views });
  }, [items, taxonomy, facets, views]);

  const index = useMemo(() => buildIndex(items, taxonomy, facets), [items, taxonomy, facets]);
  const filtered = useMemo(() => applyFilters(items, q, filters), [items, q, filters]);

  const toggleFilter = (k, v) => {
    setFilters((prev) => {
      const next = { ...prev };
      const set = new Set(next[k] || []);
      set.has(v) ? set.delete(v) : set.add(v);
      next[k] = set;
      return next;
    });
  };

  const clearFilters = () => setFilters({});

  const addItem = () => {
    const blank = {
      id: uid(),
      title: "새 콘텐츠",
      description: "",
      business: taxonomy.business?.[0] || "",
      topic: taxonomy.topic?.[0] || "",
      audience: taxonomy.audience?.[0] || "",
      format: taxonomy.format?.[0] || "",
      status: taxonomy.status?.[0] || "아이디어",
      tags: [],
      owner: "",
      lastUpdated: nowISO(),
    };
    setItems((arr) => [blank, ...arr]);
    setEditItem(blank);
  };

  const updateItem = (patch) => {
    setItems((arr) => arr.map((it) => (it.id === patch.id ? { ...it, ...patch, lastUpdated: nowISO() } : it)));
  };

  const deleteSelected = () => {
    if (!confirm(`${selected.size}개 삭제할까요?`)) return;
    setItems((arr) => arr.filter((it) => !selected.has(it.id)));
    setSelected(new Set());
  };

  const saveView = () => {
    const name = prompt("이 뷰의 이름? (예: K-12_AI_중등)");
    if (!name) return;
    const serial = serializeFilters(filters, q);
    setViews((v) => [{ id: uid(), name, serial }, ...v ]);
  };

  const applyView = (v) => {
    const { q: qv, filters: fv } = deserializeFilters(v.serial);
    setQ(qv || "");
    const obj = {};
    Object.entries(fv || {}).forEach(([k, arr]) => (obj[k] = new Set(arr)));
    setFilters(obj);
  };

  const removeView = (id) => setViews((v) => v.filter((x) => x.id !== id));

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ items, taxonomy, facets, views }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `catalog-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImport = (payload) => {
    try {
      const data = JSON.parse(payload);
      if (data.items) setItems(data.items);
      if (data.taxonomy) setTaxonomy(data.taxonomy);
      if (data.facets) setFacets(data.facets);
      if (data.views) setViews(data.views);
      setImportOpen(false);
    } catch (e) {
      alert("JSON 파싱 오류: " + e.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-40 bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <h1 className="text-xl font-bold">콘텐츠 카탈로그 & 인덱싱</h1>
          <span className="text-xs text-gray-500">(로컬 저장 · JSON 가져오기/내보내기 · 뷰 저장)</span>
          <div className="ml-auto flex items-center gap-2">
            <button className="px-3 py-1.5 rounded-lg bg-black text-white" onClick={addItem} disabled={shareMode}>+ 새 콘텐츠</button>
            <button className="px-3 py-1.5 rounded-lg border" onClick={() => setBatchOpen(true)} disabled={shareMode || selected.size===0}>일괄 편집</button>
            <button className="px-3 py-1.5 rounded-lg border" onClick={() => setTaxoOpen(true)} disabled={shareMode}>분류(택소노미)</button>
            <button className="px-3 py-1.5 rounded-lg border" onClick={() => setImportOpen(true)}>가져오기</button>
            <button className="px-3 py-1.5 rounded-lg border" onClick={exportJSON}>내보내기</button>
            <label className="inline-flex items-center gap-2 text-sm ml-2">
              <input type="checkbox" checked={shareMode} onChange={(e)=>setShareMode(e.target.checked)} />
              공유 모드(읽기 전용)
            </label>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-12 gap-4">
        {/* Left: Facets */}
        <aside className="col-span-12 lg:col-span-3 bg-white rounded-2xl shadow-sm border p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">필터</h2>
            <button className="text-sm text-gray-600 hover:underline" onClick={clearFilters}>초기화</button>
          </div>
          <div className="mb-4">
            <input className="w-full border rounded-xl px-3 py-2" placeholder="검색(제목/설명/태그/소유자)" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {facets.map((f) => (
            <FacetBlock
              key={f.key}
              facet={f}
              values={taxonomy[f.key] || []}
              indexCounts={index[f.key] || {}}
              activeSet={filters[f.key] || new Set()}
              onToggle={(v) => toggleFilter(f.key, v)}
            />
          ))}
          <FacetTags indexCounts={index.tags || {}} activeSet={filters.tags || new Set()} onToggle={(v) => toggleFilter("tags", v)} />

          {/* Saved Views */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">저장된 뷰</h3>
              <button className="text-sm text-gray-600 hover:underline" onClick={saveView}>저장</button>
            </div>
            {views.length === 0 && (<p className="text-sm text-gray-500">현재 필터를 뷰로 저장해두면 재사용할 수 있어요.</p>)}
            <ul className="space-y-2">
              {views.map((v) => (
                <li key={v.id} className="flex items-center justify-between">
                  <button className="text-left hover:underline" onClick={() => applyView(v)}>{v.name}</button>
                  {!shareMode && (<button className="text-xs text-gray-500" onClick={() => removeView(v.id)}>삭제</button>)}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Right: Table */}
        <section className="col-span-12 lg:col-span-9 bg-white rounded-2xl shadow-sm border p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm text-gray-600">총 {filtered.length}개 / 선택 {selected.size}개</div>
            {!shareMode && (
              <div className="flex items-center gap-2">
                <button className="px-3 py-1.5 rounded-lg border" onClick={deleteSelected} disabled={selected.size===0}>삭제</button>
              </div>
            )}
          </div>
          <ItemTable items={filtered} selected={selected} setSelected={setSelected} onOpen={(it) => setEditItem(it)} shareMode={shareMode} />
        </section>
      </main>

      {/* Modals */}
      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="콘텐츠 편집" wide>
        {editItem && (
          <ItemEditor
            item={editItem}
            taxonomy={taxonomy}
            facets={facets}
            onChange={(patch) => {
              setEditItem({ ...editItem, ...patch });
              updateItem({ ...editItem, ...patch });
            }}
            onDuplicate={() => {
              const clone = { ...editItem, id: uid(), title: editItem.title + " (복제)", lastUpdated: nowISO() };
              setItems((arr) => [clone, ...arr]);
            }}
          />
        )}
      </Modal>

      <Modal open={taxoOpen} onClose={() => setTaxoOpen(false)} title="분류(택소노미) 관리" wide>
        <TaxonomyEditor
          facets={facets}
          taxonomy={taxonomy}
          onChange={({ facets: nf, taxonomy: nt }) => {
            setFacets(nf);
            setTaxonomy(nt);
          }}
        />
      </Modal>

      <Modal open={batchOpen} onClose={() => setBatchOpen(false)} title="일괄 편집">
        <BatchEditor
          count={selected.size}
          taxonomy={taxonomy}
          onApply={(patch) => {
            setItems((arr) =>
              arr.map((it) =>
                selected.has(it.id)
                  ? {
                      ...it,
                      ...(typeof patch.tags === "function" ? { tags: patch.tags(it.tags) } : {}),
                      ...Object.fromEntries(Object.entries(patch).filter(([k]) => k !== "__tags_add__" && k !== "tags")),
                      lastUpdated: nowISO(),
                    }
                  : it
              )
            );
            setBatchOpen(false);
          }}
        />
      </Modal>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="데이터 가져오기(JSON)">
        <ImportJSON onImport={onImport} />
      </Modal>
    </div>
  );
}

// --- Components ------------------------------------------------------------
function FacetBlock({ facet, values, indexCounts, activeSet, onToggle }) {
  return (
    <div className="mb-4">
      <h4 className="font-medium mb-2">{facet.label}</h4>
      <div className="flex flex-wrap">
        {values.length === 0 && <span className="text-sm text-gray-500">값 없음</span>}
        {values.map((v) => (
          <Chip key={v} active={activeSet?.has(v)} onClick={() => onToggle(v)} count={indexCounts[v] || 0}>
            {v}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function FacetTags({ indexCounts, activeSet, onToggle }) {
  const all = Object.entries(indexCounts).sort((a, b) => b[1] - a[1]).slice(0, 30);
  if (all.length === 0) return null;
  return (
    <div className="mb-4">
      <h4 className="font-medium mb-2">태그</h4>
      <div className="flex flex-wrap">
        {all.map(([tag, cnt]) => (
          <Chip key={tag} active={activeSet?.has(tag)} onClick={() => onToggle(tag)} count={cnt}>
            #{tag}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function ItemTable({ items, selected, setSelected, onOpen, shareMode }) {
  const [sortKey, setSortKey] = useState("lastUpdated");
  const [asc, setAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      const va = a[sortKey] ?? "";
      const vb = b[sortKey] ?? "";
      if (va < vb) return asc ? -1 : 1;
      if (va > vb) return asc ? 1 : -1;
      return 0;
    });
    return copy;
  }, [items, sortKey, asc]);

  const toggleAll = (e) => {
    if (e.target.checked) setSelected(new Set(sorted.map((it) => it.id)));
    else setSelected(new Set());
  };

  const toggleOne = (id) => {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const header = (key, label) => (
    <th
      className="px-3 py-2 text-left cursor-pointer select-none"
      onClick={() => (setSortKey(key), setAsc(key === sortKey ? !asc : false))}
      title="정렬"
    >
      {label}
      <span className="ml-1 text-xs text-gray-400">{sortKey === key ? (asc ? "▲" : "▼") : ""}</span>
    </th>
  );

  return (
    <div className="overflow-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-3 py-2 w-10">
              <input type="checkbox" onChange={toggleAll} checked={selected.size>0 && selected.size===sorted.length} />
            </th>
            {header("title", "제목")}
            {header("business", "사업")}
            {header("topic", "주제")}
            {header("audience", "대상")}
            {header("format", "형식")}
            {header("status", "상태")}
            {header("owner", "소유자")}
            {header("lastUpdated", "수정일")}
          </tr>
        </thead>
        <tbody>
          {sorted.map((it) => (
            <tr key={it.id} className="border-t hover:bg-gray-50">
              <td className="px-3 py-2 align-top">
                <input type="checkbox" checked={selected.has(it.id)} onChange={() => toggleOne(it.id)} />
              </td>
              <td className="px-3 py-2 align-top">
                <button className="font-medium hover:underline" onClick={() => onOpen(it)}>{it.title}</button>
                <div className="text-gray-500 line-clamp-2 max-w-xl">{it.description}</div>
                <div className="mt-1 space-x-1">
                  {(it.tags||[]).map((t) => (
                    <span key={t} className="inline-block text-xs bg-gray-100 px-2 py-0.5 rounded-full">#{t}</span>
                  ))}
                </div>
              </td>
              <td className="px-3 py-2 align-top">{it.business}</td>
              <td className="px-3 py-2 align-top">{it.topic}</td>
              <td className="px-3 py-2 align-top">{it.audience}</td>
              <td className="px-3 py-2 align-top">{it.format}</td>
              <td className="px-3 py-2 align-top">{it.status}</td>
              <td className="px-3 py-2 align-top">{it.owner}</td>
              <td className="px-3 py-2 align-top whitespace-nowrap">{it.lastUpdated}</td>
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr><td colSpan={9} className="px-3 py-12 text-center text-gray-500">결과 없음</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ItemEditor({ item, taxonomy, facets, onChange, onDuplicate }) {
  const [local, setLocal] = useState(item);
  useEffect(()=>setLocal(item), [item?.id]);

  const set = (k, v) => {
    setLocal((l) => ({ ...l, [k]: v }));
    onChange({ [k]: v, id: item.id });
  };

  const updateTags = (raw) => {
    const tags = raw.split(",").map((s)=>s.trim()).filter(Boolean);
    set("tags", tags);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className="text-sm">제목</label>
        <input className="w-full border rounded-xl px-3 py-2 mb-3" value={local.title} onChange={(e)=>set("title", e.target.value)} />
        <label className="text-sm">설명</label>
        <textarea className="w-full border rounded-xl px-3 py-2 mb-3" rows={6} value={local.description} onChange={(e)=>set("description", e.target.value)} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {facets.map((f)=> (
            <div key={f.key}>
              <label className="text-sm">{f.label}</label>
              <select className="w-full border rounded-xl px-3 py-2" value={local[f.key]||""} onChange={(e)=>set(f.key, e.target.value)}>
                {(["", ...(taxonomy[f.key]||[])]).map((v)=> <option key={v} value={v}>{v||"(빈 값)"}</option>)}
              </select>
            </div>
          ))}
          <div>
            <label className="text-sm">소유자</label>
            <input className="w-full border rounded-xl px-3 py-2" value={local.owner||""} onChange={(e)=>set("owner", e.target.value)} />
          </div>
          <div>
            <label className="text-sm">태그(쉼표로 구분)</label>
            <input className="w-full border rounded-xl px-3 py-2" value={(local.tags||[]).join(", ")} onChange={(e)=>updateTags(e.target.value)} />
          </div>
        </div>
      </div>

      <div>
        <div className="p-3 bg-gray-50 border rounded-xl text-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="font-medium">메타</div>
            <button className="text-xs px-2 py-1 border rounded-lg" onClick={onDuplicate}>복제</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="text-gray-500">ID</div><div className="font-mono text-xs">{item.id}</div>
            <div className="text-gray-500">수정일</div><div>{item.lastUpdated}</div>
          </div>
        </div>
        <div className="mt-4 text-sm text-gray-600">
          <p>· 분류값은 <b>분류(택소노미) 관리</b>에서 추가/수정하세요.</p>
          <p>· 태그는 자유롭게 입력 후 쉼표로 구분합니다.</p>
        </div>
      </div>
    </div>
  );
}

function TaxonomyEditor({ facets, taxonomy, onChange }) {
  const [localFacets, setLocalFacets] = useState(facets);
  const [localTaxo, setLocalTaxo] = useState(taxonomy);
  const keyRef = useRef();
  const labelRef = useRef();

  const addFacet = () => {
    const key = (keyRef.current?.value || "").trim();
    const label = (labelRef.current?.value || "").trim();
    if (!key || !label) return alert("key/label 필요");
    if (localFacets.some((f) => f.key === key)) return alert("이미 존재하는 key");
    const nf = [...localFacets, { key, label }];
    const nt = { ...localTaxo, [key]: [] };
    setLocalFacets(nf);
    setLocalTaxo(nt);
    keyRef.current.value = "";
    labelRef.current.value = "";
  };

  const save = () => onChange({ facets: localFacets, taxonomy: localTaxo });

  const addValue = (k, v) => {
    setLocalTaxo((t) => ({ ...t, [k]: [...(t[k] || []), v] }));
  };
  const removeValue = (k, v) => {
    setLocalTaxo((t) => ({ ...t, [k]: (t[k] || []).filter((x) => x !== v) }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-2">
        <div>
          <label className="text-sm">새 facet key</label>
          <input ref={keyRef} className="border rounded-xl px-3 py-2" placeholder="예: program" />
        </div>
        <div>
          <label className="text-sm">라벨</label>
          <input ref={labelRef} className="border rounded-xl px-3 py-2" placeholder="예: 프로그램" />
        </div>
        <button className="px-3 py-2 rounded-xl border" onClick={addFacet}>추가</button>
        <button className="px-3 py-2 rounded-xl bg-black text-white" onClick={save}>저장</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {localFacets.map((f) => (
          <div key={f.key} className="border rounded-xl p-3">
            <div className="font-medium mb-2">{f.label} <span className="text-gray-400">({f.key})</span></div>
            <FacetValueEditor
              values={localTaxo[f.key] || []}
              onAdd={(v) => addValue(f.key, v)}
              onRemove={(v) => removeValue(f.key, v)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function FacetValueEditor({ values, onAdd, onRemove }) {
  const inputRef = useRef();
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 bg-gray-100 px-2 py-1 rounded-full text-sm">
            {v}
            <button className="text-xs" onClick={() => onRemove(v)}>✕</button>
          </span>
        ))}
        {values.length === 0 && <span className="text-sm text-gray-500">값 없음</span>}
      </div>
      <div className="flex gap-2">
        <input ref={inputRef} className="flex-1 border rounded-xl px-3 py-2" placeholder="값 추가" />
        <button className="px-3 py-2 rounded-xl border" onClick={() => { const v = (inputRef.current?.value||"").trim(); if (!v) return; onAdd(v); inputRef.current.value = ""; }}>추가</button>
      </div>
    </div>
  );
}

function BatchEditor({ count, taxonomy, onApply }) {
  const [patch, setPatch] = useState({});
  const set = (k,v) => setPatch((p)=> ({...p, [k]: v}));

  return (
    <div className="space-y-3">
      <div className="text-sm text-gray-600">선택된 {count}개 항목에 아래 변경 사항을 적용합니다.</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Object.keys(taxonomy).map((k)=> (
          <div key={k}>
            <label className="text-sm">{labelFor(k)}</label>
            <select className="w-full border rounded-xl px-3 py-2" value={patch[k] || ""} onChange={(e)=>set(k, e.target.value)}>
              <option value="">(변경 없음)</option>
              {(taxonomy[k]||[]).map((v)=> <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        ))}
        <div className="md:col-span-2">
          <label className="text-sm">태그 추가(쉼표 구분)</label>
          <input className="w-full border rounded-xl px-3 py-2" placeholder="예: AI, 평가" onChange={(e)=>set("__tags_add__", e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end">
        <button className="px-3 py-2 rounded-xl bg-black text-white" onClick={() => {
          const out = { ...patch };
          if (patch["__tags_add__"]) out.tags = (prev) => Array.from(new Set([...(prev||[]), ...patch["__tags_add__"].split(",").map(s=>s.trim()).filter(Boolean)]));
          onApply(out);
        }}>적용</button>
      </div>
    </div>
  );
}

function ImportJSON({ onImport }) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">이전 내보내기(JSON) 내용을 붙여넣거나 파일을 열어 텍스트를 복사해 붙여넣으세요.</p>
      <textarea className="w-full border rounded-xl px-3 py-2" rows={12} value={text} onChange={(e)=>setText(e.target.value)} />
      <div className="flex justify-end gap-2">
        <button className="px-3 py-2 rounded-xl border" onClick={()=>setText("")}>지우기</button>
        <button className="px-3 py-2 rounded-xl bg-black text-white" onClick={()=>onImport(text)}>가져오기</button>
      </div>
    </div>
  );
}

// --- Helpers ---------------------------------------------------------------
function labelFor(k){
  const map = { business:"사업", topic:"주제", audience:"대상", format:"형식", status:"상태" };
  return map[k] || k;
}

function serializeFilters(filters, q){
  const obj = {};
  Object.entries(filters).forEach(([k, set]) => (obj[k] = Array.from(set||[])));
  return JSON.stringify({ q, filters: obj });
}
function deserializeFilters(serial){
  try { return JSON.parse(serial) } catch { return { q:"", filters:{} } }
}
