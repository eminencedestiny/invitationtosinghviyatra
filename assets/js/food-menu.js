/*! food-menu.js - daily Jain menu. Dietary labels render ONLY for ids the organiser set on an item. */
(function (w) {
  'use strict';
  var Y = w.Yatra, F = Y.Food = {};
  var root, menu = { days: [], mealCategories: [], dietaryLabels: [] }, sel = null;
  F.mount = function (el) { root = el; };
  F.set = function (m) { menu = m || menu; if (root) F.render(); };
  function pickDay() {
    if (sel && menu.days.some(function (d) { return d.date === sel; })) return sel;
    var t = Y.todayStr(), hit = menu.days.filter(function (d) { return d.date === t; })[0] || menu.days.filter(function (d) { return d.date > t; })[0] || menu.days[0];
    return hit ? hit.date : null;
  }
  F.render = function () {
    if (!root) return; sel = pickDay();
    var catMap = {}; (menu.mealCategories || []).forEach(function (c) { catMap[c.id] = c; });
    var dietMap = {}; (menu.dietaryLabels || []).forEach(function (c) { dietMap[c.id] = c; });
    var html = '<div class="sheet-title menu-title"><h2>' + Y.bi('fm.title') + '</h2></div>';
    if (!menu.days.length) { root.innerHTML = html + '<div class="empty-state">' + Y.orn('kalash', 'es-ic') + '<p>' + Y.gu(Y.t('fm.emptyAll')) + '</p></div>'; return; }
    html += '<nav class="day-tabs" role="tablist">' + menu.days.map(function (d) { var on = d.date === sel; return '<button role="tab" type="button" class="dtab' + (on ? ' on' : '') + '" data-d="' + d.date + '" aria-selected="' + on + '"><span class="dn">' + (Y.weekdayGu(d.date) ? Y.gu(Y.weekdayGu(d.date)) : Y.esc(Y.enDate(d.date, { weekday: 'short', day: undefined, month: undefined, year: undefined }))) + '</span><span class="dd">' + Y.gu(Y.guDigits(d.date.slice(8, 10) + '/' + d.date.slice(5, 7))) + '</span>' + (d.date === Y.todayStr() ? '<span class="tag">' + Y.gu(Y.t('common.today')) + '</span>' : '') + '</button>'; }).join('') + '</nav>';
    var day = menu.days.filter(function (d) { return d.date === sel; })[0];
    if (day) {
      if (day.note) html += '<p class="fm-note">' + Y.gu(day.note) + '</p>';
      var slots = menu.mealCategories || [], byCat = {}; (day.meals || []).forEach(function (m) { byCat[m.category] = m; });
      var showT = Y.flag('enableMenuTimes'), emptyTxt = menu.emptySlot || Y.t('fm.empty');
      html += '<div class="meal-grid">' + slots.map(function (c, i) {
        var ml = byCat[c.id] || { items: [] }, items = ml.items || [], time = ml.time || c.defaultTime || '';
        return '<section class="meal slot-' + Y.esc(c.id) + (items.length ? '' : ' is-empty') + '" style="--i:' + i + '"><header><span class="m-ic"><span class="m-no">' + (i + 1) + '</span>' + Y.icon(c.icon || 'utensils') + '</span><div class="m-tt"><h3>' + Y.gu(c.gu) + '</h3>' +
          '<div class="m-sub">' + (c.sub ? '<span class="chip-s">' + Y.gu(c.sub) + '</span>' : '') + (c.en ? '<small class="en">' + Y.esc(c.en) + (c.subEn ? ' · ' + Y.esc(c.subEn) : '') + '</small>' : '') + '</div></div>' +
          (showT && time ? '<span class="meal-t">' + Y.icon('clock') + Y.gu(time) + '</span>' : '') + '</header>' + (ml.note ? '<p class="meal-n">' + Y.gu(ml.note) + '</p>' : '') +
          (items.length ? '<ul>' + items.map(function (it) {
            var tags = (it.dietary || []).map(function (id) { return dietMap[id] ? '<span class="diet">' + Y.gu(dietMap[id].gu) + '</span>' : ''; }).join('');
            return '<li>' + (it.image ? '<img loading="lazy" src="' + Y.esc(it.image) + '" alt="">' : '<span class="bul">' + Y.orn('lotus') + '</span>') + '<div><div class="mi-n">' + Y.gu(it.gu) + (it.en ? '<small class="en">' + Y.esc(it.en) + '</small>' : '') + '</div>' + (it.desc ? '<div class="mi-d">' + Y.gu(it.desc) + '</div>' : '') + (it.note ? '<div class="mi-d">' + Y.gu(it.note) + '</div>' : '') + (tags ? '<div class="diets">' + tags + '</div>' : '') + '</div></li>';
          }).join('') + '</ul>' : '<p class="slot-empty">' + Y.orn('lotus', 'se-ic') + '<span>' + Y.gu(emptyTxt) + '</span></p>') + '</section>';
      }).join('') + '</div>';
    }
    root.innerHTML = html;
    Y.$$('.dtab', root).forEach(function (b) { b.addEventListener('click', function () { sel = b.getAttribute('data-d'); F.render(); }); });
  };
})(window);
