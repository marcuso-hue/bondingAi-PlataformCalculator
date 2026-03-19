import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  TIERS,
  AZURE_BREAKDOWN,
  VM_LEVELS,
  WORKOS,
  DIRSYNC,
  ONBOARDING,
  DR_RATE,
  LP,
} from "./data/constants";

export default function App() {
  const [tab, setTab] = useState("est");
  const [prop, setProp] = useState({
    owner: "Danilo Nato",
    date: new Date().toLocaleDateString("en-US"),
    version: "v1",
    customer: "",
    country: "",
    industry: "",
    scope: "",
    type: "Platform",
  });

  // Platform config
  const [tierId, setTierId] = useState("T1");
  const [vmId, setVmId] = useState("L4");
  const [envs, setEnvs] = useState(2);
  const [cur, setCur] = useState("USD");
  const [rate, setRate] = useState(DR_RATE);
  const [workOS, setWorkOS] = useState(true);
  const [dirSync, setDirSync] = useState(false);
  const [onboard, setOnboard] = useState(false);
  const [tierOpen, setTierOpen] = useState(false);

  // DRE
  const [commPct, setCommPct] = useState(0.25);
  const [gaPct, setGaPct] = useState(0.1);
  const [taxRate, setTaxRate] = useState(0.21); // USD default

  const tier = TIERS.find((t) => t.id === tierId);
  const vm = VM_LEVELS.find((v) => v.id === vmId);

  // ─── Price calculation ─────────────────────────────────────────────────────
  // Formula: (Tier + VM + [WorkOS] + [DirSync]) × environments
  const unitPrice = useMemo(() => {
    let p = (tier?.price || 0) + (vm?.price || 0);
    if (workOS) p += WORKOS.price;
    if (dirSync) p += DIRSYNC.price;
    return p;
  }, [tier, vm, workOS, dirSync]);

  const unitCost = useMemo(() => {
    let c = (tier?.cost || 0) + (vm?.cost || 0);
    if (workOS) c += WORKOS.cost;
    if (dirSync) c += DIRSYNC.cost;
    return c;
  }, [tier, vm, workOS, dirSync]);

  // Onboarding is a one-time fee (not × envs, not monthly)
  const onboardingPrice = onboard ? ONBOARDING.price : 0;
  const onboardingCost = onboard ? ONBOARDING.cost : 0;

  const totalMonthly = unitPrice * envs;
  const totalAnnual = totalMonthly * 12;
  const totalCost = unitCost * envs;

  // ─── DRE ──────────────────────────────────────────────────────────────────
  const D = useMemo(() => {
    const grossRev = totalMonthly;
    const netRev = grossRev; // no discounts/returns for platform
    const cogs = totalCost;
    const grossProfit = netRev - cogs;
    const grossMargin = netRev ? grossProfit / netRev : 0;
    const commission = netRev * commPct;
    const ga = netRev * gaPct;
    const totalOPEX = commission + ga;
    const ebit = grossProfit - totalOPEX;
    const ebitMargin = netRev ? ebit / netRev : 0;

    let taxes = 0;
    let taxDetail = {};

    if (cur === "BRL") {
      const iss = grossRev * LP.iss;
      const pis = grossRev * LP.pis;
      const cofins = grossRev * LP.cofins;
      const csll = grossRev * LP.csll;
      const irrf = grossRev * LP.irrf;
      taxes = iss + pis + cofins + csll + irrf;
      taxDetail = { iss, pis, cofins, csll, irrf }; // Chaves arrumadas para bater com LP
    } else {
      taxes = ebit > 0 ? ebit * taxRate : 0;
      taxDetail = {};
    }

    const net = ebit - taxes;
    const netMargin = netRev ? net / netRev : 0;

    return {
      grossRev,
      netRev,
      cogs,
      grossProfit,
      grossMargin,
      commission,
      ga,
      totalOPEX,
      ebit,
      ebitMargin,
      taxes,
      taxDetail,
      net,
      netMargin,
    };
  }, [totalMonthly, totalCost, commPct, gaPct, taxRate, cur]);

  const fmt = (v, d = 0) => {
    const n = v || 0;
    if (cur === "USD") {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: d,
        minimumFractionDigits: d,
      }).format(n);
    }
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: d,
      minimumFractionDigits: d,
    }).format(n * rate);
  };

  const fmtPct = (v) => `${(v * 100).toFixed(1)}%`;
  const sc = (v) =>
    v > 0 ? "var(--green)" : v < 0 ? "var(--red)" : "var(--g3)";

  // breakdown for summary
  const breakdown = [
    {
      label: `Azure Infra (${tierId})`,
      price: (tier?.price || 0) * envs,
      cost: (tier?.cost || 0) * envs,
      recurring: true,
    },
    {
      label: `VM Level (${vmId})`,
      price: (vm?.price || 0) * envs,
      cost: (vm?.cost || 0) * envs,
      recurring: true,
    },
    ...(workOS
      ? [
          {
            label: "WorkOS IAM",
            price: WORKOS.price * envs,
            cost: WORKOS.cost * envs,
            recurring: true,
          },
        ]
      : []),
    ...(dirSync
      ? [
          {
            label: "Directory Sync",
            price: DIRSYNC.price * envs,
            cost: DIRSYNC.cost * envs,
            recurring: true,
          },
        ]
      : []),
    ...(onboard
      ? [
          {
            label: "Onboarding",
            price: onboardingPrice,
            cost: onboardingCost,
            recurring: false,
          },
        ]
      : []),
  ];

  // DRE row renderers
  const sec = (lbl) => (
    <tr className="dre-sec" key={`s-${lbl}`}>
      <td colSpan={4}>{lbl}</td>
    </tr>
  );

  const row = (key, label, mo, yr, opts = {}) => {
    const {
      indent = false,
      bold = false,
      hl = false,
      signed = false,
      pctVal = null,
      auto = false,
      editPct = false,
      pctState = null,
      setPct = null,
    } = opts;
    const vc = signed ? sc(mo) : bold ? "var(--g7)" : "var(--g5)";
    return (
      <tr
        key={key}
        className={`${hl ? "dre-hl" : ""} ${bold ? "dre-bold" : ""}`}
      >
        <td
          style={{
            paddingLeft: indent ? 32 : 18,
            color: bold ? "var(--g7)" : "var(--g5)",
            fontSize: 12,
          }}
        >
          {label}
          {auto && <span className="auto-tag">auto</span>}
        </td>
        <td>
          {editPct ? (
            <div className="pct-row">
              <input
                className="pct-in"
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={(pctState * 100).toFixed(1)}
                onChange={(e) =>
                  setPct((parseFloat(e.target.value) || 0) / 100)
                }
                onFocus={(e) => (e.target.style.borderColor = "var(--g4)")}
                onBlur={(e) => (e.target.style.borderColor = "var(--g1)")}
              />
              <span className="pct-lbl">%</span>
              <span
                style={{
                  fontFamily: "var(--fm)",
                  fontSize: 12,
                  color: "var(--g5)",
                  minWidth: 100,
                  textAlign: "right",
                }}
              >
                {fmt(mo)}
              </span>
            </div>
          ) : (
            <span
              style={{
                fontFamily: "var(--fm)",
                fontSize: bold ? 13 : 12,
                fontWeight: bold ? 500 : 300,
                color: vc,
              }}
            >
              {fmt(mo)}
            </span>
          )}
        </td>
        <td>
          {!editPct && (
            <span
              style={{
                fontFamily: "var(--fm)",
                fontSize: bold ? 13 : 12,
                fontWeight: bold ? 500 : 300,
                color: vc,
              }}
            >
              {fmt(yr)}
            </span>
          )}
        </td>
        <td
          style={{
            color:
              pctVal !== null
                ? pctVal >= 0
                  ? "var(--green)"
                  : "var(--red)"
                : "var(--g3)",
          }}
        >
          {pctVal !== null ? fmtPct(pctVal) : ""}
        </td>
      </tr>
    );
  };

  return (
    <div className="app">
      {/* HEADER */}
      <div className="hd no-print">
        <div className="logo">
          <div className="logo-mark">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 2C5.8 2 4 3.8 4 6C4 7.6 5 8.9 6.4 9.4L8 10L9.6 9.4C11 8.9 12 7.6 12 6C12 3.8 10.2 2 8 2Z"
                fill="#444"
              />
              <path
                d="M6.4 9.4C4.8 10.2 3.2 11.6 3.2 13.6H8L9.6 12.8L8 10Z"
                fill="#666"
              />
            </svg>
          </div>
          bonding<span className="logo-ai">AI</span>
          <span className="logo-sep">·</span>
          <span className="logo-sub">Platform Calculator</span>
        </div>
        <div className="hr-right">
          {cur === "BRL" && (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span className="rate-lbl">USD/BRL</span>
              <input
                className="rate-in"
                type="number"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(parseFloat(e.target.value) || DR_RATE)}
              />
            </div>
          )}
          <div className="cur-grp">
            <button
              className={`cur-btn ${cur === "USD" ? "on" : ""}`}
              onClick={() => setCur("USD")}
            >
              USD
            </button>
            <button
              className={`cur-btn ${cur === "BRL" ? "on" : ""}`}
              onClick={() => setCur("BRL")}
            >
              BRL
            </button>
          </div>
          <button className="btn-exp" onClick={() => window.print()}>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export PDF
          </button>
        </div>
      </div>

      {/* TABS */}
      <div className="tabs no-print">
        {[
          ["est", "Estimator"],
          ["sum", "Summary"],
          ["dre", "DRE"],
        ].map(([k, l]) => (
          <button
            key={k}
            className={`tab ${tab === k ? "on" : ""}`}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>

      {/* ── ESTIMATOR ── */}
      {tab === "est" && (
        <div className="ct no-print">
          <div className="g2 mb18">
            {/* Left: Proposal info */}
            <div>
              <div className="card mb14">
                <div className="card-hd">
                  <span className="ctitle">Proposal Info</span>
                </div>
                <div style={{ padding: 14 }}>
                  <div className="frow" style={{ marginBottom: 9 }}>
                    <div className="fg">
                      <label className="flbl">Owner</label>
                      <input
                        className="fin"
                        value={prop.owner}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, owner: e.target.value }))
                        }
                      />
                    </div>
                    <div className="fg">
                      <label className="flbl">Version</label>
                      <input
                        className="fin"
                        value={prop.version}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, version: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="frow" style={{ marginBottom: 9 }}>
                    <div className="fg">
                      <label className="flbl">Customer</label>
                      <input
                        className="fin"
                        placeholder="Name"
                        value={prop.customer}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, customer: e.target.value }))
                        }
                      />
                    </div>
                    <div className="fg">
                      <label className="flbl">Country</label>
                      <input
                        className="fin"
                        placeholder="e.g. USA"
                        value={prop.country}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, country: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="frow" style={{ marginBottom: 9 }}>
                    <div className="fg">
                      <label className="flbl">Industry</label>
                      <input
                        className="fin"
                        placeholder="e.g. FinTech"
                        value={prop.industry}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, industry: e.target.value }))
                        }
                      />
                    </div>
                    <div className="fg">
                      <label className="flbl">Program Type</label>
                      <input
                        className="fin"
                        value={prop.type}
                        onChange={(e) =>
                          setProp((p) => ({ ...p, type: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="fg">
                    <label className="flbl">Scope</label>
                    <input
                      className="fin"
                      placeholder="Brief description…"
                      value={prop.scope}
                      onChange={(e) =>
                        setProp((p) => ({ ...p, scope: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Azure Tier */}
              <div className="card mb14">
                <div className="card-hd">
                  <span className="ctitle">Azure Infrastructure Tier</span>
                </div>
                <div style={{ padding: 14 }}>
                  {/* Tier selector — compact */}
                  <div className="seg" style={{ marginBottom: 10 }}>
                    {TIERS.map((t) => (
                      <button
                        key={t.id}
                        className={`seg-btn ${tierId === t.id ? "on" : ""}`}
                        onClick={() => setTierId(t.id)}
                      >
                        {t.label}
                        {t.price > 0 ? " · " + fmt(t.price) + "/mo" : " — soon"}
                      </button>
                    ))}
                  </div>
                  {/* Collapsible breakdown */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                      padding: "6px 0",
                      userSelect: "none",
                    }}
                    onClick={() => setTierOpen((v) => !v)}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--g3)"
                      strokeWidth="2"
                      style={{
                        transform: tierOpen ? "rotate(180deg)" : "none",
                        transition: ".15s",
                        flexShrink: 0,
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        letterSpacing: ".08em",
                        textTransform: "uppercase",
                        color: "var(--g3)",
                      }}
                    >
                      {tierOpen ? "Hide" : "View"} included services
                    </span>
                  </div>
                  {tierOpen && (
                    <div
                      style={{
                        marginTop: 4,
                        borderTop: "1px solid var(--g1)",
                        paddingTop: 8,
                      }}
                    >
                      {AZURE_BREAKDOWN.map((a) => (
                        <div
                          key={a.item}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "5px 0",
                            borderBottom: "1px solid #0d0d0d",
                          }}
                        >
                          <span style={{ fontSize: 11, color: "var(--g4)" }}>
                            {a.item}
                          </span>
                          <span
                            style={{
                              fontFamily: "var(--fm)",
                              fontSize: 11,
                              color: "var(--g5)",
                              fontWeight: 300,
                            }}
                          >
                            {fmt(a.price * (tierId === "T1" ? 1 : 0))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Add-ons */}
              <div className="card">
                <div className="card-hd">
                  <span className="ctitle">Add-ons</span>
                </div>
                <div style={{ padding: 14 }}>
                  <div
                    className={`tog-row ${workOS ? "on" : ""}`}
                    onClick={() => setWorkOS((v) => !v)}
                  >
                    <div className="tog-info">
                      <div className={`tog-label ${workOS ? "on" : ""}`}>
                        WorkOS — IAM (User access mgt)
                      </div>
                      <div className="tog-sub">
                        SSO, user management, session control
                      </div>
                    </div>
                    <span className={`tog-price ${workOS ? "on" : ""}`}>
                      {fmt(WORKOS.price)}/mo
                    </span>
                    <div className={`switch ${workOS ? "on" : ""}`} />
                  </div>
                  <div
                    className={`tog-row ${dirSync ? "on" : ""}`}
                    onClick={() => setDirSync((v) => !v)}
                  >
                    <div className="tog-info">
                      <div className={`tog-label ${dirSync ? "on" : ""}`}>
                        Directory Sync
                      </div>
                      <div className="tog-sub">
                        Additional directory sync with IAM
                      </div>
                    </div>
                    <span className={`tog-price ${dirSync ? "on" : ""}`}>
                      {fmt(DIRSYNC.price)}/mo
                    </span>
                    <div className={`switch ${dirSync ? "on" : ""}`} />
                  </div>
                  <div
                    className={`tog-row ${onboard ? "on" : ""}`}
                    onClick={() => setOnboard((v) => !v)}
                  >
                    <div className="tog-info">
                      <div className={`tog-label ${onboard ? "on" : ""}`}>
                        Onboarding
                      </div>
                      <div className="tog-sub">
                        One-time setup, training & go-live support
                      </div>
                    </div>
                    <span className={`tog-price ${onboard ? "on" : ""}`}>
                      {fmt(ONBOARDING.price)} one-time
                    </span>
                    <div className={`switch ${onboard ? "on" : ""}`} />
                  </div>

                  {/* Environments */}
                  <div style={{ marginTop: 14 }}>
                    <div className="flbl" style={{ marginBottom: 10 }}>
                      Number of Environments
                    </div>
                    <div className="env-row">
                      <button
                        className="env-btn"
                        onClick={() => setEnvs((v) => Math.max(1, v - 1))}
                      >
                        −
                      </button>
                      <span className="env-val">{envs}</span>
                      <button
                        className="env-btn"
                        onClick={() => setEnvs((v) => Math.min(10, v + 1))}
                      >
                        +
                      </button>
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--g3)",
                          marginLeft: 4,
                        }}
                      >
                        env{envs !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: VM level + live total */}
            <div>
              {/* Live KPIs */}
              <div
                className="mrow"
                style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 14 }}
              >
                <div className="mc">
                  <div className="mlbl">Monthly Total</div>
                  <div className="mval">{fmt(totalMonthly)}</div>
                  <div className="msub">
                    {envs} env{envs !== 1 ? "s" : ""}
                  </div>
                </div>
                <div className="mc">
                  <div className="mlbl">Annual Total</div>
                  <div className="mval" style={{ fontSize: 18 }}>
                    {fmt(totalAnnual)}
                  </div>
                  <div className="msub">12 months</div>
                </div>
                <div className="mc">
                  <div className="mlbl">Unit Price / Env</div>
                  <div className="mval" style={{ fontSize: 18 }}>
                    {fmt(unitPrice)}
                  </div>
                  <div className="msub">per environment/mo</div>
                </div>
                <div className="mc">
                  <div className="mlbl">Up to {vm?.users || "—"} users</div>
                  <div className="mval" style={{ fontSize: 18 }}>
                    {vm?.gpu || "—"}
                  </div>
                  <div className="msub">
                    {vm?.machine} · {cur}
                  </div>
                </div>
              </div>

              {/* VM Level selector — compact */}
              <div className="card">
                <div className="card-hd">
                  <span className="ctitle">VM Specification Level</span>
                </div>
                <div style={{ padding: 14 }}>
                  {/* Compact button row */}
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      marginBottom: 12,
                    }}
                  >
                    {VM_LEVELS.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setVmId(v.id)}
                        style={{
                          background: vmId === v.id ? "var(--g7)" : "var(--b3)",
                          border: `1px solid ${vmId === v.id ? "var(--g6)" : "var(--g1)"}`,
                          color: vmId === v.id ? "var(--b0)" : "var(--g4)",
                          fontFamily: "var(--ff)",
                          fontSize: 12,
                          fontWeight: 700,
                          padding: "6px 14px",
                          borderRadius: 7,
                          cursor: "pointer",
                          transition: "all .13s",
                        }}
                      >
                        {v.id}
                      </button>
                    ))}
                  </div>
                  {/* Selected VM detail */}
                  {vm && (
                    <div
                      style={{
                        background: "var(--b2)",
                        border: "1px solid var(--g1)",
                        borderRadius: 8,
                        padding: "12px 14px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: 10,
                        }}
                      >
                        <div>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: "var(--w)",
                            }}
                          >
                            {vm.id}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              color: "var(--g4)",
                              marginLeft: 8,
                            }}
                          >
                            {vm.machine}
                          </span>
                        </div>
                        <span
                          style={{
                            fontFamily: "var(--fm)",
                            fontSize: 14,
                            fontWeight: 300,
                            color: "var(--g7)",
                          }}
                        >
                          {fmt(vm.price)}/mo
                        </span>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr 1fr",
                          gap: "6px 16px",
                        }}
                      >
                        {[
                          ["CPU", vm.cpu],
                          ["Memory", vm.mem],
                          ["GPU", vm.gpu],
                          ["VRAM", vm.vram],
                          ["Max Users", "≤ " + vm.users],
                          ["Cost", fmt(vm.cost) + "/mo"],
                        ].map(([k, v_]) => (
                          <div key={k}>
                            <div
                              style={{
                                fontSize: 9,
                                fontWeight: 600,
                                letterSpacing: ".08em",
                                textTransform: "uppercase",
                                color: "var(--g3)",
                                marginBottom: 2,
                              }}
                            >
                              {k}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--fm)",
                                fontSize: 11,
                                color: "var(--g5)",
                                fontWeight: 300,
                              }}
                            >
                              {v_}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Component breakdown */}
              <div className="card" style={{ marginTop: 14 }}>
                <div className="card-hd">
                  <span className="ctitle">Price Breakdown · per month</span>
                </div>
                <div className="table-scroll">
                  <table className="dt" style={{ marginTop: 0 }}>
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Unit</th>
                        <th>× Envs</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.map((b) => (
                        <tr key={b.label}>
                          <td>
                            {b.label}
                            {!b.recurring && (
                              <span
                                style={{
                                  fontSize: 9,
                                  background: "var(--b2)",
                                  border: "1px solid var(--g1)",
                                  color: "var(--g3)",
                                  padding: "1px 5px",
                                  borderRadius: 4,
                                  marginLeft: 6,
                                  fontWeight: 600,
                                  letterSpacing: ".06em",
                                }}
                              >
                                ONE-TIME
                              </span>
                            )}
                          </td>
                          <td className="av">
                            {b.recurring ? fmt(b.price / envs) : "—"}
                          </td>
                          <td style={{ color: "var(--g3)" }}>
                            {b.recurring ? envs : "—"}
                          </td>
                          <td className="av">{fmt(b.price)}</td>
                        </tr>
                      ))}
                      <tr className="tr">
                        <td>TOTAL MONTHLY</td>
                        <td>{fmt(unitPrice)}</td>
                        <td>{envs}</td>
                        <td>{fmt(totalMonthly)}</td>
                      </tr>
                      {onboard && (
                        <tr style={{ background: "var(--b2)" }}>
                          <td style={{ color: "var(--g5)", fontSize: 12 }}>
                            + Onboarding (one-time)
                          </td>
                          <td
                            style={{
                              textAlign: "right",
                              fontFamily: "var(--fm)",
                              fontSize: 12,
                              color: "var(--g6)",
                              fontWeight: 300,
                            }}
                            colSpan={3}
                          >
                            {fmt(onboardingPrice)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SUMMARY ── */}
      {tab === "sum" && (
        <div className="ct no-print">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 18,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "var(--w)",
                  letterSpacing: "-.01em",
                }}
              >
                Platform Summary
              </div>
              <div style={{ fontSize: 12, color: "var(--g3)", marginTop: 2 }}>
                {prop.customer || "—"}
                {prop.scope ? " · " + prop.scope : ""}
              </div>
            </div>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                background: "var(--g7)",
                color: "var(--b0)",
                fontFamily: "var(--ff)",
                fontSize: 12,
                fontWeight: 600,
                padding: "7px 14px",
                borderRadius: 7,
                border: "none",
                cursor: "pointer",
              }}
              onClick={() => window.print()}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export PDF
            </button>
          </div>

          <div className="mrow mb18">
            <div className="mc">
              <div className="mlbl">Monthly Investment</div>
              <div className="mval">{fmt(totalMonthly)}</div>
              <div className="msub">
                USD · {envs} env{envs !== 1 ? "s" : ""}
              </div>
            </div>
            <div className="mc">
              <div className="mlbl">Annual Investment</div>
              <div className="mval" style={{ fontSize: 18 }}>
                {fmt(totalAnnual)}
              </div>
              <div className="msub">12 months</div>
            </div>
            <div className="mc">
              <div className="mlbl">Net Income / mo</div>
              <div
                className="mval"
                style={{
                  fontSize: 18,
                  color: D.net >= 0 ? "var(--green)" : "var(--red)",
                }}
              >
                {fmt(D.net)}
              </div>
              <div className="msub">After taxes & OPEX</div>
            </div>
            <div className="mc">
              <div className="mlbl">Net Margin</div>
              <div
                className="mval"
                style={{
                  fontSize: 18,
                  color: D.netMargin >= 0 ? "var(--green)" : "var(--red)",
                }}
              >
                {fmtPct(D.netMargin)}
              </div>
              <div className="msub">on net revenue</div>
            </div>
          </div>

          {/* Config summary */}
          <div className="g2 mb18">
            <div className="card">
              <div className="card-hd">
                <span className="ctitle">Configuration</span>
              </div>
              <div style={{ padding: 0 }}>
                {[
                  [
                    "Azure Tier",
                    tierId + " — " + fmt(tier?.price || 0) + "/mo",
                  ],
                  ["VM Level", vmId + " — " + vm?.machine + " · " + vm?.gpu],
                  ["CPU / Memory", vm?.cpu + " · " + vm?.mem],
                  ["VRAM", vm?.vram],
                  ["Max Users", (vm?.users || 0) + " users per environment"],
                  ["Environments", envs],
                  [
                    "WorkOS IAM",
                    workOS
                      ? "Enabled — " + fmt(WORKOS.price) + "/mo"
                      : "Disabled",
                  ],
                  [
                    "Directory Sync",
                    dirSync
                      ? "Enabled — " + fmt(DIRSYNC.price) + "/mo"
                      : "Disabled",
                  ],
                  [
                    "Onboarding",
                    onboard
                      ? "Included — " + fmt(ONBOARDING.price) + " one-time"
                      : "Not included",
                  ],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "9px 16px",
                      borderBottom: "1px solid #0d0d0d",
                    }}
                  >
                    <span style={{ fontSize: 12, color: "var(--g4)" }}>
                      {k}
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--fm)",
                        fontSize: 12,
                        fontWeight: 300,
                        color: "var(--g6)",
                      }}
                    >
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              {/* Cost vs Price */}
              <div className="card mb14">
                <div className="card-hd">
                  <span className="ctitle">
                    Cost vs Selling Price · Monthly
                  </span>
                </div>
                <div className="table-scroll">
                  <table className="dt">
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Cost</th>
                        <th>Price</th>
                        <th>Margin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.map((b) => (
                        <tr key={b.label}>
                          <td>{b.label}</td>
                          <td style={{ color: "var(--g4)" }}>{fmt(b.cost)}</td>
                          <td className="av">{fmt(b.price)}</td>
                          <td
                            style={{
                              color: "var(--green)",
                              fontFamily: "var(--fm)",
                              fontSize: 11,
                            }}
                          >
                            {b.cost > 0
                              ? fmtPct((b.price - b.cost) / b.price)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                      <tr className="tr">
                        <td>TOTAL</td>
                        <td>{fmt(totalCost)}</td>
                        <td>{fmt(totalMonthly)}</td>
                        <td style={{ color: "var(--green)" }}>
                          {fmtPct((totalMonthly - totalCost) / totalMonthly)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              {/* Margin visual */}
              <div className="card">
                <div className="card-hd">
                  <span className="ctitle">Margin Overview</span>
                </div>
                <div style={{ padding: 16 }}>
                  {[
                    ["Gross Profit Margin", D.grossMargin, D.grossProfit],
                    ["EBIT Margin", D.ebitMargin, D.ebit],
                    ["Net Income Margin", D.netMargin, D.net],
                  ].map(([lbl, pct, val]) => (
                    <div key={lbl} style={{ marginBottom: 14 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ fontSize: 11, color: "var(--g4)" }}>
                          {lbl}
                        </span>
                        <div style={{ textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: "var(--fm)",
                              fontSize: 14,
                              fontWeight: 300,
                              color: val >= 0 ? "var(--green)" : "var(--red)",
                            }}
                          >
                            {fmtPct(pct)}
                          </span>
                          <span
                            style={{
                              fontFamily: "var(--fm)",
                              fontSize: 10,
                              color: "var(--g3)",
                              marginLeft: 8,
                            }}
                          >
                            {fmt(val)}/mo
                          </span>
                        </div>
                      </div>
                      <div className="margin-bar">
                        <div
                          className="margin-fill"
                          style={{
                            width: `${Math.max(0, Math.min(100, pct * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Monthly / Annual table */}
          <div className="card">
            <div className="card-hd">
              <span className="ctitle">
                Pricing Detail · Monthly & Annual · USD
              </span>
            </div>
            <div className="table-scroll">
              <table className="dt">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Unit Price</th>
                    <th>× Envs</th>
                    <th>Monthly</th>
                    <th>Annual</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((b) => (
                    <tr key={b.label}>
                      <td>{b.label}</td>
                      <td>{fmt(b.price / envs)}</td>
                      <td style={{ color: "var(--g3)" }}>{envs}</td>
                      <td className="av">{fmt(b.price)}</td>
                      <td className="av">{fmt(b.price * 12)}</td>
                    </tr>
                  ))}
                  <tr className="tr">
                    <td>TOTAL</td>
                    <td>{fmt(unitPrice)}</td>
                    <td>{envs}</td>
                    <td>{fmt(totalMonthly)}</td>
                    <td>{fmt(totalAnnual)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── DRE ── */}
      {tab === "dre" && (
        <div className="ct no-print">
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 700,
                color: "var(--w)",
                letterSpacing: "-.01em",
              }}
            >
              Financial Results — Platform DRE
            </div>
            <div style={{ fontSize: 12, color: "var(--g3)", marginTop: 2 }}>
              Revenue and COGS from configuration.{" "}
              {cur === "BRL"
                ? "Taxes: Lucro Presumido (ISS 2% + PIS 0,65% + COFINS 3% + CSLL 1% + IRrf 1,5%)."
                : "Tax rate: " + fmtPct(taxRate) + " on EBIT."}{" "}
              {cur === "BRL" ? "Rate: R$" + rate + "/USD." : ""}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "680px 1fr",
              gap: 20,
              alignItems: "start",
            }}
          >
            <div className="card dre-card">
              <div className="dre-scroll">
                <table className="dre-t">
                  <thead>
                    <tr>
                      <td className="dre-col">Line Item</td>
                      <td className="dre-col" style={{ textAlign: "right" }}>
                        Monthly · USD
                      </td>
                      <td className="dre-col" style={{ textAlign: "right" }}>
                        Annual · USD
                      </td>
                      <td className="dre-col" style={{ textAlign: "right" }}>
                        % Net Rev.
                      </td>
                    </tr>
                  </thead>
                  <tbody>
                    {sec("Revenue")}
                    {row("gr", "Gross Revenue", D.grossRev, D.grossRev * 12, {
                      bold: true,
                      hl: true,
                      auto: true,
                      pctVal: 1,
                    })}
                    {row("nr", "Net Revenue", D.netRev, D.netRev * 12, {
                      bold: true,
                      hl: true,
                      pctVal: 1,
                    })}

                    {sec("COGS — Infrastructure Cost")}
                    {row(
                      "lb",
                      "Platform Infrastructure (cost)",
                      D.cogs,
                      D.cogs * 12,
                      {
                        indent: true,
                        auto: true,
                      },
                    )}
                    {row(
                      "gp",
                      "Gross Profit",
                      D.grossProfit,
                      D.grossProfit * 12,
                      {
                        bold: true,
                        hl: true,
                        signed: true,
                        pctVal: D.grossMargin,
                      },
                    )}

                    {sec("Operating Expenses")}
                    {row(
                      "cm",
                      "Sales Commission",
                      D.commission,
                      D.commission * 12,
                      {
                        indent: true,
                        editPct: true,
                        pctState: commPct,
                        setPct: setCommPct,
                        pctVal: commPct,
                      },
                    )}
                    {row("ga", "General & Administrative", D.ga, D.ga * 12, {
                      indent: true,
                      editPct: true,
                      pctState: gaPct,
                      setPct: setGaPct,
                      pctVal: gaPct,
                    })}
                    {row("to", "Total OPEX", D.totalOPEX, D.totalOPEX * 12, {
                      bold: true,
                      hl: true,
                      pctVal: D.netRev ? D.totalOPEX / D.netRev : 0,
                    })}

                    {row("eb", "EBIT — Operating Income", D.ebit, D.ebit * 12, {
                      bold: true,
                      hl: true,
                      signed: true,
                      pctVal: D.ebitMargin,
                    })}

                    {sec(
                      cur === "BRL"
                        ? "Taxes — Lucro Presumido (s/ Receita Bruta)"
                        : "Taxes",
                    )}
                    {cur === "USD" ? (
                      <tr key="tx">
                        <td
                          style={{
                            paddingLeft: 32,
                            color: "var(--g5)",
                            fontSize: 12,
                          }}
                        >
                          Income Tax
                          <span style={{ marginLeft: 8 }}>
                            <input
                              className="pct-in"
                              style={{ width: 64 }}
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              value={(taxRate * 100).toFixed(0)}
                              onChange={(e) =>
                                setTaxRate(
                                  (parseFloat(e.target.value) || 0) / 100,
                                )
                              }
                              onFocus={(e) =>
                                (e.target.style.borderColor = "var(--g4)")
                              }
                              onBlur={(e) =>
                                (e.target.style.borderColor = "var(--g1)")
                              }
                            />
                            <span className="pct-lbl" style={{ marginLeft: 4 }}>
                              %
                            </span>
                          </span>
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontFamily: "var(--fm)",
                            fontSize: 12,
                            fontWeight: 300,
                            color: "var(--g5)",
                          }}
                        >
                          {fmt(D.taxes)}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontFamily: "var(--fm)",
                            fontSize: 12,
                            fontWeight: 300,
                            color: "var(--g5)",
                          }}
                        >
                          {fmt(D.taxes * 12)}
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontFamily: "var(--fm)",
                            fontSize: 11,
                            color: "var(--g3)",
                          }}
                        >
                          {fmtPct(D.netRev ? D.taxes / D.netRev : 0)}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {[
                          ["ISS", LP.iss, "iss"],
                          ["PIS", LP.pis, "pis"],
                          ["COFINS", LP.cofins, "cofins"],
                          ["CSLL", LP.csll, "csll"],
                          ["IRrf", LP.irrf, "irrf"],
                        ].map(([name, rate_, key_]) => {
                          const val = D.taxDetail?.[key_] || 0;
                          return (
                            <tr key={name}>
                              <td
                                style={{
                                  paddingLeft: 32,
                                  color: "var(--g5)",
                                  fontSize: 12,
                                }}
                              >
                                {name} — {fmtPct(rate_)} s/ receita bruta
                              </td>
                              <td
                                style={{
                                  textAlign: "right",
                                  fontFamily: "var(--fm)",
                                  fontSize: 12,
                                  fontWeight: 300,
                                  color: "var(--g5)",
                                }}
                              >
                                {fmt(val)}
                              </td>
                              <td
                                style={{
                                  textAlign: "right",
                                  fontFamily: "var(--fm)",
                                  fontSize: 12,
                                  fontWeight: 300,
                                  color: "var(--g5)",
                                }}
                              >
                                {fmt(val * 12)}
                              </td>
                              <td
                                style={{
                                  textAlign: "right",
                                  fontFamily: "var(--fm)",
                                  fontSize: 11,
                                  color: "var(--g3)",
                                }}
                              >
                                {fmtPct(rate_)}
                              </td>
                            </tr>
                          );
                        })}
                        {row("tt", "Total Taxes", D.taxes, D.taxes * 12, {
                          bold: true,
                          hl: true,
                          pctVal: D.netRev ? D.taxes / D.netRev : 0,
                        })}
                      </>
                    )}

                    {row("ni", "Net Income", D.net, D.net * 12, {
                      bold: true,
                      hl: true,
                      signed: true,
                      pctVal: D.netMargin,
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* KPIs */}
            <div>
              <div
                className="mrow"
                style={{ gridTemplateColumns: "1fr 1fr", gap: 10 }}
              >
                {[
                  ["Gross Revenue /mo", D.grossRev, false],
                  [
                    "Gross Profit /mo",
                    D.grossProfit,
                    true,
                    `Margin: ${fmtPct(D.grossMargin)}`,
                  ],
                  ["EBIT /mo", D.ebit, true, `Margin: ${fmtPct(D.ebitMargin)}`],
                  [
                    "Net Income /mo",
                    D.net,
                    true,
                    `Margin: ${fmtPct(D.netMargin)}`,
                  ],
                  ["Annual Revenue", D.grossRev * 12, false],
                  ["Annual Net Income", D.net * 12, true],
                ].map(([lbl, val, signed, sub]) => (
                  <div className="mc" key={lbl}>
                    <div className="mlbl">{lbl}</div>
                    <div
                      className="mval"
                      style={{
                        fontSize: 18,
                        color: signed
                          ? val >= 0
                            ? "var(--green)"
                            : "var(--red)"
                          : "var(--w)",
                      }}
                    >
                      {fmt(val)}
                    </div>
                    {sub && <div className="msub">{sub}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT */}
      <div className="po pdf">
        <div className="pdf-hd">
          <div>
            <div className="pdf-logo">
              bonding<span className="pdf-logo-ai">AI</span>
            </div>
            <div className="pdf-tag">
              The AIOS for Enterprises · Platform Proposal
            </div>
          </div>
          <div className="pdf-dt">
            {prop.date} · {prop.version}
          </div>
        </div>
        <div className="pdf-sec">
          <div className="pdf-st">Proposal Details</div>
          <div className="pdf-ig">
            <div>
              <div className="pdf-il">Owner</div>
              <div className="pdf-iv">{prop.owner}</div>
            </div>
            <div>
              <div className="pdf-il">Customer</div>
              <div className="pdf-iv">{prop.customer || "—"}</div>
            </div>
            <div>
              <div className="pdf-il">Country · Industry</div>
              <div className="pdf-iv">
                {[prop.country, prop.industry].filter(Boolean).join(" · ") ||
                  "—"}
              </div>
            </div>
            <div>
              <div className="pdf-il">Program Type</div>
              <div className="pdf-iv">{prop.type}</div>
            </div>
            <div>
              <div className="pdf-il">Date</div>
              <div className="pdf-iv">{prop.date}</div>
            </div>
            <div>
              <div className="pdf-il">Version</div>
              <div className="pdf-iv">{prop.version}</div>
            </div>
          </div>
          {prop.scope && (
            <div
              style={{
                marginTop: 8,
                fontSize: 10,
                color: "#555",
                background: "#f9f9f9",
                padding: "7px 10px",
                borderRadius: 4,
                borderLeft: "2px solid #bbb",
              }}
            >
              <b>Scope:</b> {prop.scope}
            </div>
          )}
        </div>
        <div className="pdf-sec">
          <div className="pdf-st">Platform Configuration</div>
          <div className="pdf-ig">
            <div>
              <div className="pdf-il">Azure Tier</div>
              <div className="pdf-iv">
                {tierId} — {fmt(tier?.price || 0)}/mo
              </div>
            </div>
            <div>
              <div className="pdf-il">VM Level</div>
              <div className="pdf-iv">
                {vmId} — {vm?.machine}
              </div>
            </div>
            <div>
              <div className="pdf-il">Compute</div>
              <div className="pdf-iv">
                {vm?.cpu} · {vm?.mem} · {vm?.gpu}
              </div>
            </div>
            <div>
              <div className="pdf-il">Environments</div>
              <div className="pdf-iv">{envs}</div>
            </div>
            <div>
              <div className="pdf-il">WorkOS IAM</div>
              <div className="pdf-iv">{workOS ? "Enabled" : "Disabled"}</div>
            </div>
            <div>
              <div className="pdf-il">Directory Sync</div>
              <div className="pdf-iv">{dirSync ? "Enabled" : "Disabled"}</div>
            </div>
          </div>
        </div>
        <div className="pdf-sec">
          <div className="pdf-st">Commercial Summary</div>
          <div className="pdf-kpis">
            <div className="pdf-kpi">
              <div className="pdf-kl">Monthly Investment</div>
              <div className="pdf-kv">{fmt(totalMonthly)}</div>
            </div>
            <div className="pdf-kpi">
              <div className="pdf-kl">Annual Investment</div>
              <div className="pdf-kv">{fmt(totalAnnual)}</div>
            </div>
            <div className="pdf-kpi">
              <div className="pdf-kl">Net Income /mo</div>
              <div className="pdf-kv">{fmt(D.net)}</div>
            </div>
            <div className="pdf-kpi">
              <div className="pdf-kl">Net Margin</div>
              <div className="pdf-kv">{fmtPct(D.netMargin)}</div>
            </div>
          </div>
        </div>
        <div className="pdf-sec">
          <div className="pdf-st">Price Breakdown</div>
          <table className="pdf-t" style={{ maxWidth: 500 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>Component</th>
                <th>Unit Price</th>
                <th>× Envs</th>
                <th>Monthly</th>
                <th>Annual</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((b) => (
                <tr key={b.label}>
                  <td>{b.label}</td>
                  <td>{fmt(b.price / envs)}</td>
                  <td>{envs}</td>
                  <td>{fmt(b.price)}</td>
                  <td>{fmt(b.price * 12)}</td>
                </tr>
              ))}
              <tr className="ptt">
                <td>TOTAL</td>
                <td>{fmt(unitPrice)}</td>
                <td>{envs}</td>
                <td>{fmt(totalMonthly)}</td>
                <td>{fmt(totalAnnual)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="pdf-sec">
          <div className="pdf-st">Financial Results (DRE) · USD</div>
          <table className="pdf-t" style={{ maxWidth: 480 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>Item</th>
                <th>Monthly</th>
                <th>Annual</th>
                <th>% Net Rev.</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Gross Revenue", D.grossRev, D.grossRev * 12, 1],
                [
                  "Infrastructure Cost",
                  D.cogs,
                  D.cogs * 12,
                  D.netRev ? D.cogs / D.netRev : 0,
                ],
                [
                  "Gross Profit",
                  D.grossProfit,
                  D.grossProfit * 12,
                  D.grossMargin,
                ],
                ["Sales Commission", D.commission, D.commission * 12, commPct],
                ["G&A", D.ga, D.ga * 12, gaPct],
                ["EBIT", D.ebit, D.ebit * 12, D.ebitMargin],
                [
                  "Taxes",
                  D.taxes,
                  D.taxes * 12,
                  D.netRev ? D.taxes / D.netRev : 0,
                ],
                ["Net Income", D.net, D.net * 12, D.netMargin],
              ].map(([l, mo, yr, p]) => (
                <tr key={l}>
                  <td>{l}</td>
                  <td>{fmt(mo)}</td>
                  <td>{fmt(yr)}</td>
                  <td>{fmtPct(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pdf-foot">
          <span>bondingAI AIOS · Platform Proposal · Confidential</span>
          <span>{prop.date}</span>
        </div>
      </div>
    </div>
  );
}
