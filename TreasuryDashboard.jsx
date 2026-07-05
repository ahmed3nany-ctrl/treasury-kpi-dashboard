import React, { useState, useMemo } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";

/* ------------------------------------------------------------------ */
/*  Sample data — replace with your own subsidiaries / figures        */
/* ------------------------------------------------------------------ */

const sampleData = [
  {
    id: "sub1",
    name: "Subsidiary 1",
    sector: "Hospitality",
    cash: 4200000,
    cashTrend: [3100000, 3400000, 3800000, 3600000, 4000000, 4200000],
    ar: 1800000,
    ap: 1200000,
    inventory: 650000,
    revenue: 9200000,
    cogs: 6100000,
    opex: 2100000,
    facilityLimit: 5000000,
    facilityUsed: 3100000,
    budgetRevenue: 9800000,
    thirteenWeekCF: true,
    arAging: true,
    budgetSubmitted: true,
  },
  {
    id: "sub2",
    name: "Subsidiary 2",
    sector: "Real Estate",
    cash: 1650000,
    cashTrend: [1900000, 1750000, 1700000, 1600000, 1550000, 1650000],
    ar: 2400000,
    ap: 900000,
    inventory: 0,
    revenue: 4100000,
    cogs: 2600000,
    opex: 1100000,
    facilityLimit: 2000000,
    facilityUsed: 1850000,
    budgetRevenue: 4500000,
    thirteenWeekCF: false,
    arAging: true,
    budgetSubmitted: true,
  },
  {
    id: "sub3",
    name: "Subsidiary 3",
    sector: "Travel & Tourism",
    cash: 890000,
    cashTrend: [1100000, 1050000, 950000, 900000, 870000, 890000],
    ar: 610000,
    ap: 740000,
    inventory: 40000,
    revenue: 2300000,
    cogs: 1500000,
    opex: 700000,
    facilityLimit: 800000,
    facilityUsed: 780000,
    budgetRevenue: 2500000,
    thirteenWeekCF: false,
    arAging: false,
    budgetSubmitted: false,
  },
  {
    id: "sub4",
    name: "Subsidiary 4",
    sector: "Agriculture",
    cash: 2100000,
    cashTrend: [1800000, 1900000, 2000000, 1950000, 2050000, 2100000],
    ar: 950000,
    ap: 1100000,
    inventory: 1200000,
    revenue: 5400000,
    cogs: 3900000,
    opex: 1000000,
    facilityLimit: 3000000,
    facilityUsed: 1400000,
    budgetRevenue: 5200000,
    thirteenWeekCF: false,
    arAging: true,
    budgetSubmitted: true,
  },
];

/* ------------------------------------------------------------------ */
/*  KPI thresholds — tune per sector                                   */
/* ------------------------------------------------------------------ */

const kpiThresholds = {
  ccc: { good: 30, warn: 60 },          // days
  nor: { good: 0.75, warn: 0.9 },       // opex+cogs / revenue
  grossMargin: { good: 0.35, warn: 0.2 },
  facilityUtil: { good: 0.7, warn: 0.9 },
  budgetVariance: { good: -0.05, warn: -0.15 }, // negative = under budget
};

function trafficLight(value, { good, warn }, higherIsBetter = false) {
  if (higherIsBetter) {
    if (value >= good) return "green";
    if (value >= warn) return "amber";
    return "red";
  }
  if (value <= good) return "green";
  if (value <= warn) return "amber";
  return "red";
}

const COLORS = {
  green: "#2f9e6e",
  amber: "#d9a441",
  red: "#c65b4e",
  bg: "#0f1b2d",
  panel: "#152438",
  accent: "#5aa9c9",
  text: "#e8edf2",
  subtext: "#8ba0b5",
};

/* ------------------------------------------------------------------ */
/*  KPI calculations                                                   */
/* ------------------------------------------------------------------ */

function computeKPIs(entity) {
  const dso = (entity.ar / entity.revenue) * 365;
  const dpo = (entity.ap / entity.cogs) * 365;
  const dio = entity.inventory > 0 ? (entity.inventory / entity.cogs) * 365 : 0;
  const ccc = dso + dio - dpo;
  const grossMargin = (entity.revenue - entity.cogs) / entity.revenue;
  const nor = (entity.cogs + entity.opex) / entity.revenue;
  const facilityUtil = entity.facilityUsed / entity.facilityLimit;
  const budgetVariance = (entity.revenue - entity.budgetRevenue) / entity.budgetRevenue;

  const flags = [];
  if (!entity.thirteenWeekCF) flags.push({ level: "HIGH", label: "13-Week CF missing" });
  if (entity.inventory === 0 && entity.sector !== "Travel & Tourism")
    flags.push({ level: "MED", label: "Inventory/WIP not reported" });
  if (!entity.arAging) flags.push({ level: "MED", label: "AR aging & bad debt schedule missing" });
  if (!entity.budgetSubmitted) flags.push({ level: "LOW", label: "Budget figures not submitted" });

  return { dso, dpo, dio, ccc, grossMargin, nor, facilityUtil, budgetVariance, flags };
}

/* ------------------------------------------------------------------ */
/*  AI insights — swap the endpoint/key for your own provider          */
/* ------------------------------------------------------------------ */

async function generateInsights(entity, kpis) {
  const apiKey = import.meta?.env?.VITE_ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Fallback so the dashboard works with zero configuration
    return {
      risks: [
        `${entity.name}: CCC of ${kpis.ccc.toFixed(0)} days is above target — working capital is tying up cash.`,
        kpis.facilityUtil > 0.85 ? `Facility utilization at ${(kpis.facilityUtil * 100).toFixed(0)}% leaves little headroom.` : null,
      ].filter(Boolean),
      actions: ["Tighten AR collection cycle", "Review facility limit vs. seasonal cash needs"],
      positives: kpis.grossMargin > 0.3 ? [`Gross margin holding at ${(kpis.grossMargin * 100).toFixed(0)}%`] : [],
    };
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      messages: [{
        role: "user",
        content: `Given these treasury KPIs for ${entity.name}: ${JSON.stringify(kpis)}, return a JSON object with "risks", "actions", and "positives" arrays (short bullet strings, no preamble).`,
      }],
    }),
  });
  const data = await res.json();
  try {
    return JSON.parse(data.content.find((c) => c.type === "text").text);
  } catch {
    return { risks: ["Could not parse AI response"], actions: [], positives: [] };
  }
}

/* ------------------------------------------------------------------ */
/*  UI subcomponents                                                    */
/* ------------------------------------------------------------------ */

function KPICard({ label, value, unit = "", light }) {
  return (
    <div style={{
      background: COLORS.panel, borderRadius: 10, padding: "14px 16px",
      borderLeft: `4px solid ${COLORS[light]}`, minWidth: 140,
    }}>
      <div style={{ fontSize: 11, color: COLORS.subtext, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 22, color: COLORS.text, fontWeight: 600, marginTop: 4 }}>{value}{unit}</div>
    </div>
  );
}

function FlagBadge({ level, label }) {
  const color = level === "HIGH" ? COLORS.red : level === "MED" ? COLORS.amber : COLORS.subtext;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span style={{
        fontSize: 10, fontWeight: 700, color: "#0f1b2d", background: color,
        borderRadius: 4, padding: "2px 6px", letterSpacing: 0.5,
      }}>{level}</span>
      <span style={{ fontSize: 13, color: COLORS.text }}>{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main dashboard                                                      */
/* ------------------------------------------------------------------ */

export default function TreasuryDashboard() {
  const [selected, setSelected] = useState("consolidated");
  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  const entity = selected === "consolidated" ? null : sampleData.find((s) => s.id === selected);
  const allKPIs = useMemo(() => sampleData.map((e) => ({ ...e, kpis: computeKPIs(e) })), []);

  const consolidated = useMemo(() => {
    const totalCash = sampleData.reduce((s, e) => s + e.cash, 0);
    const totalRevenue = sampleData.reduce((s, e) => s + e.revenue, 0);
    const totalBudget = sampleData.reduce((s, e) => s + e.budgetRevenue, 0);
    const totalFacility = sampleData.reduce((s, e) => s + e.facilityLimit, 0);
    const totalUsed = sampleData.reduce((s, e) => s + e.facilityUsed, 0);
    const cashTrend = sampleData[0].cashTrend.map((_, i) =>
      sampleData.reduce((s, e) => s + e.cashTrend[i], 0)
    );
    return {
      name: "Group (Consolidated)",
      totalCash, totalRevenue, totalBudget, totalFacility, totalUsed, cashTrend,
      budgetVariance: (totalRevenue - totalBudget) / totalBudget,
      facilityUtil: totalUsed / totalFacility,
      flagCount: allKPIs.reduce((s, e) => s + e.kpis.flags.length, 0),
    };
  }, [allKPIs]);

  const chartData = (entity ? entity.cashTrend : consolidated.cashTrend).map((v, i) => ({
    month: `M${i + 1}`, cash: v,
  }));

  const kpis = entity ? computeKPIs(entity) : null;

  async function handleGenerateInsights() {
    setLoadingInsights(true);
    const target = entity || { name: "Consolidated Group" };
    const targetKPIs = kpis || {
      ccc: 0, facilityUtil: consolidated.facilityUtil, grossMargin: 0.3,
    };
    const result = await generateInsights(target, targetKPIs);
    setInsights(result);
    setLoadingInsights(false);
  }

  return (
    <div style={{ background: COLORS.bg, minHeight: "100%", padding: 24, fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 20 }}>
        <h1 style={{ color: COLORS.text, fontSize: 22, fontWeight: 700, margin: 0 }}>Treasury KPI Dashboard</h1>
        <span style={{ color: COLORS.subtext, fontSize: 12 }}>Illustrative data — Company A group</span>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <button
          onClick={() => { setSelected("consolidated"); setInsights(null); }}
          style={{
            background: selected === "consolidated" ? COLORS.accent : COLORS.panel,
            color: selected === "consolidated" ? "#0f1b2d" : COLORS.text,
            border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600,
          }}
        >Consolidated</button>
        {sampleData.map((s) => (
          <button
            key={s.id}
            onClick={() => { setSelected(s.id); setInsights(null); }}
            style={{
              background: selected === s.id ? COLORS.accent : COLORS.panel,
              color: selected === s.id ? "#0f1b2d" : COLORS.text,
              border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600,
            }}
          >{s.name}</button>
        ))}
      </div>

      {/* KPI cards */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 24 }}>
        {entity ? (
          <>
            <KPICard label="Cash" value={(entity.cash / 1_000_000).toFixed(2)} unit="M" light="green" />
            <KPICard label="CCC" value={kpis.ccc.toFixed(0)} unit=" days" light={trafficLight(kpis.ccc, kpiThresholds.ccc)} />
            <KPICard label="Gross Margin" value={(kpis.grossMargin * 100).toFixed(0)} unit="%" light={trafficLight(kpis.grossMargin, kpiThresholds.grossMargin, true)} />
            <KPICard label="Facility Util." value={(kpis.facilityUtil * 100).toFixed(0)} unit="%" light={trafficLight(kpis.facilityUtil, kpiThresholds.facilityUtil)} />
            <KPICard label="Budget Variance" value={(kpis.budgetVariance * 100).toFixed(1)} unit="%" light={trafficLight(kpis.budgetVariance, kpiThresholds.budgetVariance)} />
          </>
        ) : (
          <>
            <KPICard label="Group Cash" value={(consolidated.totalCash / 1_000_000).toFixed(2)} unit="M" light="green" />
            <KPICard label="Facility Util." value={(consolidated.facilityUtil * 100).toFixed(0)} unit="%" light={trafficLight(consolidated.facilityUtil, kpiThresholds.facilityUtil)} />
            <KPICard label="Budget Variance" value={(consolidated.budgetVariance * 100).toFixed(1)} unit="%" light={trafficLight(consolidated.budgetVariance, kpiThresholds.budgetVariance)} />
            <KPICard label="Open Data Flags" value={consolidated.flagCount} light={consolidated.flagCount > 3 ? "red" : "amber"} />
          </>
        )}
      </div>

      <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
        {/* Chart */}
        <div style={{ background: COLORS.panel, borderRadius: 12, padding: 16, flex: "1 1 420px" }}>
          <div style={{ color: COLORS.text, fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Cash Trend (6mo)</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData}>
              <CartesianGrid stroke="#22344a" strokeDasharray="3 3" />
              <XAxis dataKey="month" stroke={COLORS.subtext} fontSize={12} />
              <YAxis stroke={COLORS.subtext} fontSize={12} tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`} />
              <Tooltip formatter={(v) => `${(v / 1_000_000).toFixed(2)}M`} contentStyle={{ background: COLORS.bg, border: "none" }} />
              <Line type="monotone" dataKey="cash" stroke={COLORS.accent} strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Flags (entity view only) */}
        {entity && (
          <div style={{ background: COLORS.panel, borderRadius: 12, padding: 16, flex: "1 1 260px" }}>
            <div style={{ color: COLORS.text, fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Data Quality Flags</div>
            {kpis.flags.length === 0
              ? <div style={{ color: COLORS.subtext, fontSize: 13 }}>No flags — reporting complete.</div>
              : kpis.flags.map((f, i) => <FlagBadge key={i} {...f} />)}
          </div>
        )}

        {/* AI Insights */}
        <div style={{ background: COLORS.panel, borderRadius: 12, padding: 16, flex: "1 1 320px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ color: COLORS.text, fontSize: 14, fontWeight: 600 }}>AI Insights</div>
            <button
              onClick={handleGenerateInsights}
              disabled={loadingInsights}
              style={{
                background: COLORS.accent, color: "#0f1b2d", border: "none",
                borderRadius: 6, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer",
              }}
            >{loadingInsights ? "Thinking…" : "Generate"}</button>
          </div>
          {!insights && <div style={{ color: COLORS.subtext, fontSize: 13 }}>Click Generate for risks, actions, and positive signals.</div>}
          {insights && (
            <div style={{ fontSize: 13, color: COLORS.text, lineHeight: 1.6 }}>
              {insights.risks?.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <strong style={{ color: COLORS.red }}>Risks</strong>
                  <ul style={{ margin: "4px 0 0 18px" }}>{insights.risks.map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              )}
              {insights.actions?.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <strong style={{ color: COLORS.amber }}>Required Actions</strong>
                  <ul style={{ margin: "4px 0 0 18px" }}>{insights.actions.map((a, i) => <li key={i}>{a}</li>)}</ul>
                </div>
              )}
              {insights.positives?.length > 0 && (
                <div>
                  <strong style={{ color: COLORS.green }}>Positive Signals</strong>
                  <ul style={{ margin: "4px 0 0 18px" }}>{insights.positives.map((p, i) => <li key={i}>{p}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
