(function () {
  var DATA = null, state = { u: "smallcap" };

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function fmtDate(s) {
    if (!s) return "—";
    var d = new Date(s + "T00:00:00");
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }
  var UP = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5l7 9H5z"/></svg>';
  var DOWN = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 19l-7-9h14z"/></svg>';
  function move(v) {
    if (v === null || v === undefined) return '<span class="dir flat">new</span>';
    if (v > 0) return '<span class="dir up">' + UP + v + "</span>";
    if (v < 0) return '<span class="dir down">' + DOWN + Math.abs(v) + "</span>";
    return '<span class="dir flat">–</span>';
  }
  function pct(v) {
    if (v === null || v === undefined) return '<span style="color:var(--text-muted)">—</span>';
    var p = v * 100, c = p > 0 ? "var(--up-strong)" : p < 0 ? "var(--down-strong)" : "var(--flat)";
    return '<span style="color:' + c + '">' + (p > 0 ? "+" : p < 0 ? "−" : "") + Math.abs(p).toFixed(1) + "%</span>";
  }
  function price(v) { return "₹" + Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
  function be(r) { return r.series && r.series !== "EQ" ? '<span class="tag" title="Series ' + esc(r.series) + ': trade-to-trade, delivery only">' + esc(r.series) + "</span>" : ""; }
  function chips(list) { return list && list.length ? list.map(function (t) { return "<b>" + esc(t) + "</b>"; }).join(", ") : "none"; }

  function renderStatus() {
    var official = DATA.plan_status === "official";
    document.getElementById("as-of-date").textContent = fmtDate(DATA.asof);
    document.getElementById("status").innerHTML =
      '<span class="pill ' + (official ? "pill-good" : "pill-warning") + '"><span class="d"></span>' + (official ? "Official list" : "Preview") + "</span>" +
      "<span>" + (official
        ? "This is the list to act on at the open on <b>" + fmtDate(DATA.next_trade_date) + "</b>."
        : "Provisional: rankings change daily. The official list is fixed on Monday's close, for trading on <b>" + fmtDate(DATA.next_trade_date) + "</b>.") + "</span>" +
      '<span class="hint" style="margin-left:auto">Updated ' + esc((DATA.generated_at || "").replace("T", " ")) + "</span>";
  }

  function render() {
    var U = DATA.universes[state.u];
    if (!U) return;
    document.getElementById("counts").textContent = U.counts.ranked + " of " + U.counts.total + " stocks ranked (liquidity and history filters)";
    var top = U.rows.filter(function (r) { return r.in_top_n; });
    document.getElementById("top5").innerHTML = top.map(function (r) {
      return '<div class="wr-card"><div class="rk">#' + r.rank + "</div><div class=\"tk\">" + esc(r.ticker) + be(r) + "</div>" +
        '<div class="nm">' + esc(r.name) + "<br/>" + esc(r.industry) + "</div>" +
        '<div class="px">' + price(r.price) + "</div>" +
        '<div class="hint">1W ' + pct(r.ret5d) + " · 1M " + pct(r.ret1m) + "</div>" +
        '<div class="hint">week: ' + move(r.move_week) + " · " + r.days_in_top_n + "d in top 5</div></div>";
    }).join("");
    document.getElementById("changes").innerHTML =
      "Entered the top 5 since last week (" + fmtDate(U.prev_week) + "): " + chips(U.entered_vs_last_week) +
      ". Left the top 5: " + chips(U.exited_vs_last_week) + ".";
    document.getElementById("tbody").innerHTML = U.rows.map(function (r) {
      return '<tr class="' + (r.in_top_n ? "top5" : "") + '"><td><b>' + r.rank + '</b></td><td class="name-cell"><b>' + esc(r.ticker) + "</b>" + be(r) +
        '<br/><span class="hint">' + esc(r.name) + "</span></td><td>" + esc(r.industry) + '</td><td class="num">' + r.score.toFixed(2) + "</td>" +
        "<td>" + move(r.move_day) + "</td><td>" + move(r.move_week) + '</td><td class="num">' + price(r.price) + '</td><td class="num">' + pct(r.ret1d) +
        '</td><td class="num">' + pct(r.ret5d) + '</td><td class="num">' + pct(r.ret1m) + '</td><td class="num">' + (r.days_in_top_n || "–") + "</td></tr>";
    }).join("");
    document.getElementById("history").innerHTML = (U.history || []).map(function (h) {
      return "<tr><td>" + fmtDate(h.date) + "</td><td>" + h.top5.map(esc).join(", ") + "</td><td>" + (h.entered.length ? h.entered.map(esc).join(", ") : "–") +
        "</td><td>" + (h.exited.length ? h.exited.map(esc).join(", ") : "–") + "</td></tr>";
    }).join("") || '<tr><td colspan="4">History builds up as weeks pass.</td></tr>';
  }

  function renderBacktest() {
    var b = DATA.backtest;
    if (!b || !b.summary) return;
    document.getElementById("backtest").innerHTML =
      '<div class="table-shell" style="margin:12px 0"><div class="table-scroll"><table class="data"><thead><tr><th>Back-test variant (microcap, ₹20L, 3 years)</th><th class="num">Final</th><th class="num">Return</th><th class="num">Max drawdown</th><th class="num">Costs</th></tr></thead><tbody>' +
      b.summary.map(function (s) { return "<tr><td>" + esc(s.name) + '</td><td class="num">' + esc(s.final) + '</td><td class="num">' + esc(s.ret) + '</td><td class="num">' + esc(s.maxdd) + '</td><td class="num">' + esc(s.cost) + "</td></tr>"; }).join("") +
      "</tbody></table></div></div>";
  }

  function init() {
    var btns = document.querySelectorAll("#uni-toggle button");
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener("click", function () {
        state.u = b.getAttribute("data-u");
        Array.prototype.forEach.call(btns, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        render();
      });
    });
    fetch("/data/weekly_ranking.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (d) {
      DATA = d; renderStatus(); render(); renderBacktest();
    }).catch(function () {
      document.getElementById("status").textContent = "Could not load the ranking data.";
    });
  }
  init();
})();
