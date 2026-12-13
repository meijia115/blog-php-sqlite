/* ===================================================================
   岁月博客 admin-core.js — 后台专用公共脚本（宣纸下拉美化 + 批量计数）
   仅在后台布局加载，避免前台访客下载后台交互代码
   =================================================================== */
(function (global) {
  'use strict';

  function closeAllSelects(except) {
    document.querySelectorAll('.sy-select.is-open').forEach(function (box) {
      if (except && box === except) return;
      box.classList.remove('is-open', 'is-right', 'is-up');
      var t = box.querySelector('.sy-select-trigger');
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  }

  function syncSelectBox(box) {
    var sel = box.querySelector('select.admin-filter-select');
    if (!sel) return;
    var labelEl = box.querySelector('.sy-select-label');
    var trigger = box.querySelector('.sy-select-trigger');
    var opts = box.querySelectorAll('.sy-select-opt');
    var curOpt = sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
    var text = curOpt ? curOpt.textContent : '';
    if (labelEl) labelEl.textContent = text;
    if (trigger) trigger.title = text.trim();
    var val = sel.value;
    opts.forEach(function (b) {
      var active = b.getAttribute('data-value') === val;
      b.classList.toggle('is-selected', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function sySyncSelects() {
    document.querySelectorAll('.sy-select').forEach(syncSelectBox);
  }

  function initAdminSelects() {
    var selects = document.querySelectorAll('select.admin-filter-select');
    if (!selects.length) return;
    var valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

    selects.forEach(function (sel) {
      if (sel.dataset.syEnhanced === '1') return;
      sel.dataset.syEnhanced = '1';

      var wrap = document.createElement('div');
      var sizeCls = '';
      if (sel.classList.contains('sy-select-sm')) sizeCls = ' sy-select-sm';
      else if (sel.classList.contains('sy-select-lg') || sel.className.indexOf('min-w-[180px]') > -1) sizeCls = ' sy-select-lg';
      else sizeCls = ' sy-select-md';
      wrap.className = 'sy-select' + sizeCls;
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);

      sel.classList.add('sy-select-native');
      sel.tabIndex = -1;
      sel.setAttribute('aria-hidden', 'true');

      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'sy-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.innerHTML = '<span class="sy-select-label"></span><i class="ph ph-caret-down sy-select-caret" aria-hidden="true"></i>';

      var menu = document.createElement('div');
      menu.className = 'sy-select-menu';
      menu.setAttribute('role', 'listbox');

      function setNativeValue(v) {
        if (valueDesc && valueDesc.set) valueDesc.set.call(sel, v);
        else sel.value = v;
      }

      function rebuildOptions() {
        menu.innerHTML = '';
        Array.prototype.forEach.call(sel.options, function (opt) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sy-select-opt';
          btn.setAttribute('role', 'option');
          btn.setAttribute('data-value', opt.value);
          if (opt.disabled) btn.disabled = true;
          btn.innerHTML = '<span class="sy-select-opt-text"></span><i class="ph ph-check sy-select-check" aria-hidden="true"></i>';
          btn.querySelector('.sy-select-opt-text').textContent = opt.textContent;
          btn.addEventListener('click', function () {
            if (opt.disabled) return;
            var changed = sel.value !== opt.value;
            closeAllSelects();
            if (changed) {
              setNativeValue(opt.value);
              syncSelectBox(wrap);
              sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });
          menu.appendChild(btn);
        });
        syncSelectBox(wrap);
      }

      function openMenu(focusSelected) {
        closeAllSelects(wrap);
        wrap.classList.remove('is-right', 'is-up');
        wrap.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        var rect = menu.getBoundingClientRect();
        var trigRect = trigger.getBoundingClientRect();
        if (rect.right > global.innerWidth - 12) wrap.classList.add('is-right');
        if (trigRect.bottom + menu.offsetHeight + 12 > global.innerHeight && trigRect.top > menu.offsetHeight + 12) {
          wrap.classList.add('is-up');
        }
        if (focusSelected) {
          var target = menu.querySelector('.sy-select-opt.is-selected') || menu.querySelector('.sy-select-opt:not(:disabled)');
          if (target) target.focus();
        }
      }

      trigger.addEventListener('click', function () {
        if (wrap.classList.contains('is-open')) closeAllSelects();
        else openMenu(false);
      });

      trigger.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (wrap.classList.contains('is-open')) closeAllSelects();
          else openMenu(true);
        }
      });

      menu.addEventListener('keydown', function (e) {
        var opts = Array.prototype.slice.call(menu.querySelectorAll('.sy-select-opt:not(:disabled)'));
        if (!opts.length) return;
        var idx = opts.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          opts[(idx + 1) % opts.length].focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          opts[(idx - 1 + opts.length) % opts.length].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          opts[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          opts[opts.length - 1].focus();
        } else if (e.key === 'Tab') {
          closeAllSelects();
        }
      });

      if (valueDesc && valueDesc.configurable) {
        Object.defineProperty(sel, 'value', {
          configurable: true,
          get: function () { return valueDesc.get.call(sel); },
          set: function (v) {
            valueDesc.set.call(sel, v);
            syncSelectBox(wrap);
          }
        });
      }
      sel.addEventListener('change', function () { syncSelectBox(wrap); });
      if (sel.form) {
        sel.form.addEventListener('reset', function () { setTimeout(function () { syncSelectBox(wrap); }, 0); });
      }

      wrap.appendChild(trigger);
      wrap.appendChild(menu);
      rebuildOptions();
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.sy-select')) closeAllSelects();
    });
  }

  function syUpdateBatchCounts() {
    document.querySelectorAll('.batch-bar').forEach(function (bar) {
      var scope = bar.closest('.tab-panel') || bar.parentElement;
      if (!scope) return;
      var boxes = Array.prototype.filter.call(
        scope.querySelectorAll('tbody input[type="checkbox"], .photo-checkbox, .cover-checkbox, .msg-checkbox'),
        function (cb) { return !cb.closest('.batch-bar') && cb.offsetParent !== null; }
      );
      var checkedCount = boxes.filter(function (cb) { return cb.checked; }).length;
      var sel = bar.querySelector('.batch-selected');
      if (!sel) {
        sel = document.createElement('span');
        sel.className = 'batch-selected';
        var cnt = bar.querySelector('.batch-count, #album-count-text');
        if (cnt && cnt.parentNode) cnt.parentNode.insertBefore(sel, cnt.nextSibling);
        else bar.appendChild(sel);
      }
      sel.textContent = checkedCount > 0 ? ('· 已选 ' + checkedCount + ' 项') : '';
      var master = bar.querySelector('input[type="checkbox"]');
      if (master) master.checked = boxes.length > 0 && checkedCount === boxes.length;
    });
  }

  function initBatchCounters() {
    document.addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb || cb.type !== 'checkbox') return;
      if (cb.closest('.batch-bar') || cb.closest('.admin-table') || cb.classList.contains('photo-checkbox') || cb.classList.contains('cover-checkbox') || cb.classList.contains('msg-checkbox')) {
        setTimeout(syUpdateBatchCounts, 0);
      }
    });
    syUpdateBatchCounts();
  }

  global.sySyncSelects = sySyncSelects;
  global.syUpdateBatchCounts = syUpdateBatchCounts;
  global.syCloseAllSelects = closeAllSelects;

  function initAdmin() {
    initAdminSelects();
    initBatchCounters();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdmin);
  } else {
    initAdmin();
  }
})(window);
