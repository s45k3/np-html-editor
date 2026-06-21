// Browser logic for Визуальный редактор текста онлайн — форматирование в HTML (WYSIWYG)
// Live tool: https://nepolyakov.ru/tools/html-editor

(function () {
        var editor = document.getElementById('editor');
        var output = document.getElementById('output');
        var bubble = document.getElementById('bubble');
        var mode = 'html';
        try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
        try { document.execCommand('styleWithCSS', false, false); } catch (e) {}

        var ALLOWED_CLASS = { 'abstract':1, 'alert':1, 'faq-item':1, 'faq-q':1, 'code-block':1 };

        function exec(cmd) { editor.focus(); try { document.execCommand(cmd, false, null); } catch (e) {} sync(); }
        function currentBlock() { try { return (document.queryCommandValue('formatBlock') || '').toLowerCase(); } catch (e) { return ''; } }
        function setBlock(tag) { editor.focus(); var t = (currentBlock() === tag) ? 'p' : tag; try { document.execCommand('formatBlock', false, t); } catch (e) {} sync(); }
        function makeLink() {
            var url = prompt('Адрес ссылки (https://...)', 'https://');
            if (!url) return;
            editor.focus();
            try { document.execCommand('createLink', false, url); } catch (e) {}
            sync();
        }
        function inlineCode() {
            var sel = window.getSelection();
            if (!sel.rangeCount) return;
            var text = sel.toString(); if (!text) return;
            var code = document.createElement('code'); code.textContent = text;
            var range = sel.getRangeAt(0); range.deleteContents(); range.insertNode(code);
            sel.removeAllRanges(); sync();
        }
        function insertBlock(kind) {
            var html = '';
            if (kind === 'dl') html = '<dl><dt>Термин</dt><dd>Определение термина</dd></dl>';
            else if (kind === 'abstract') html = '<div class="abstract">Текст аннотации…</div>';
            else if (kind === 'alert') html = '<div class="alert">Важное замечание…</div>';
            else if (kind === 'faq') html = '<div class="faq-item"><div class="faq-q">Вопрос?</div><div>Ответ.</div></div>';
            else if (kind === 'code') html = '<div class="code-block">код…</div>';
            else if (kind === 'table') html = '<table><tr><th>Заголовок 1</th><th>Заголовок 2</th></tr><tr><td>Ячейка</td><td>Ячейка</td></tr></table>';
            html += '<p><br></p>';
            editor.focus();
            try { document.execCommand('insertHTML', false, html); }
            catch (e) { editor.insertAdjacentHTML('beforeend', html); }
            sync();
        }

        // ---- чистка ----
        function cleanNode(node) {
            var children = Array.prototype.slice.call(node.childNodes);
            for (var i = 0; i < children.length; i++) {
                var c = children[i];
                if (c.nodeType === 3) continue;
                if (c.nodeType !== 1) { node.removeChild(c); continue; }
                var tag = c.tagName;
                if (tag === 'B' || tag === 'STRONG') c = rename(c, 'strong');
                else if (tag === 'I' || tag === 'EM') c = rename(c, 'em');
                else if (tag === 'STRIKE' || tag === 'S' || tag === 'DEL') c = rename(c, 's');
                else if (tag === 'FONT') { unwrap(c, node); continue; }
                if (!c || c.nodeType !== 1) continue;
                tag = c.tagName;
                if (tag === 'SPAN') { unwrap(c, node); continue; }
                var keepClass = (c.getAttribute && ALLOWED_CLASS[c.getAttribute('class')]) ? c.getAttribute('class') : null;
                if (c.attributes) {
                    for (var a = c.attributes.length - 1; a >= 0; a--) {
                        var an = c.attributes[a].name;
                        if (tag === 'A' && an === 'href') continue;
                        c.removeAttribute(an);
                    }
                }
                if (keepClass) c.setAttribute('class', keepClass);
                if (tag === 'A') {
                    var href = c.getAttribute('href') || '';
                    if (/^https?:\/\//i.test(href) && href.indexOf('nepolyakov.ru') === -1) {
                        c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener');
                    }
                }
                cleanNode(c);
            }
        }
        function rename(el, name) {
            var n = document.createElement(name);
            while (el.firstChild) n.appendChild(el.firstChild);
            for (var a = 0; a < el.attributes.length; a++) n.setAttribute(el.attributes[a].name, el.attributes[a].value);
            el.parentNode.replaceChild(n, el);
            return n;
        }
        function unwrap(el, parent) { while (el.firstChild) parent.insertBefore(el.firstChild, el); parent.removeChild(el); }
        function inlineHTML(el) { return el.innerHTML.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim(); }

        // ---- HTML-сериализация ----
        function serialize(container) {
            var out = [];
            var kids = Array.prototype.slice.call(container.childNodes);
            for (var i = 0; i < kids.length; i++) {
                var c = kids[i];
                if (c.nodeType === 3) { var t = c.textContent.trim(); if (t) out.push('<p>' + t + '</p>'); continue; }
                if (c.nodeType !== 1) continue;
                var tag = c.tagName.toLowerCase();
                var cls = c.getAttribute('class');
                if (tag === 'ul' || tag === 'ol') {
                    out.push('<' + tag + '>');
                    var lis = c.querySelectorAll(':scope > li');
                    for (var j = 0; j < lis.length; j++) out.push('  <li>' + inlineHTML(lis[j]) + '</li>');
                    out.push('</' + tag + '>');
                } else if (tag === 'dl') {
                    out.push('<dl>');
                    var dn = Array.prototype.slice.call(c.children);
                    for (var d = 0; d < dn.length; d++) {
                        var dtag = dn[d].tagName.toLowerCase();
                        if (dtag === 'dt' || dtag === 'dd') out.push('  <' + dtag + '>' + inlineHTML(dn[d]) + '</' + dtag + '>');
                    }
                    out.push('</dl>');
                } else if (cls === 'faq-item') {
                    out.push('<div class="faq-item">');
                    var parts = Array.prototype.slice.call(c.children);
                    for (var k = 0; k < parts.length; k++) {
                        var pc = parts[k].getAttribute('class');
                        out.push('  <div' + (pc ? ' class="' + pc + '"' : '') + '>' + inlineHTML(parts[k]) + '</div>');
                    }
                    out.push('</div>');
                } else if (tag === 'table') {
                    out.push('<table>');
                    var rows = c.querySelectorAll('tr');
                    for (var r = 0; r < rows.length; r++) {
                        out.push('  <tr>');
                        var cells = rows[r].children;
                        for (var cc = 0; cc < cells.length; cc++) {
                            var ctag = cells[cc].tagName.toLowerCase();
                            out.push('    <' + ctag + '>' + inlineHTML(cells[cc]) + '</' + ctag + '>');
                        }
                        out.push('  </tr>');
                    }
                    out.push('</table>');
                } else {
                    var open = '<' + tag + (tag === 'a' && c.getAttribute('href') ? ' href="' + c.getAttribute('href') + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '>';
                    out.push(open + inlineHTML(c) + '</' + tag + '>');
                }
            }
            return out.join('\n').replace(/\n{3,}/g, '\n\n');
        }

        // ---- Markdown-сериализация ----
        function inlineMd(el) {
            var s = '';
            var ch = Array.prototype.slice.call(el.childNodes);
            for (var i = 0; i < ch.length; i++) {
                var n = ch[i];
                if (n.nodeType === 3) { s += n.textContent; continue; }
                if (n.nodeType !== 1) continue;
                var tg = n.tagName.toLowerCase();
                if (tg === 'strong' || tg === 'b') s += '**' + inlineMd(n) + '**';
                else if (tg === 'em' || tg === 'i') s += '*' + inlineMd(n) + '*';
                else if (tg === 's' || tg === 'del' || tg === 'strike') s += '~~' + inlineMd(n) + '~~';
                else if (tg === 'code') s += '`' + n.textContent + '`';
                else if (tg === 'a') s += '[' + inlineMd(n) + '](' + (n.getAttribute('href') || '') + ')';
                else if (tg === 'br') s += '  \n';
                else s += inlineMd(n);
            }
            return s.replace(/[ \t]+/g, ' ');
        }
        function mdSerialize(container) {
            var out = [];
            var kids = Array.prototype.slice.call(container.childNodes);
            for (var i = 0; i < kids.length; i++) {
                var c = kids[i];
                if (c.nodeType === 3) { var t = c.textContent.trim(); if (t) out.push(t); continue; }
                if (c.nodeType !== 1) continue;
                var tag = c.tagName.toLowerCase();
                var cls = c.getAttribute('class');
                if (tag === 'h2') out.push('## ' + inlineMd(c).trim());
                else if (tag === 'h3') out.push('### ' + inlineMd(c).trim());
                else if (tag === 'h1') out.push('# ' + inlineMd(c).trim());
                else if (tag === 'ul') { c.querySelectorAll(':scope > li').forEach(function (li) { out.push('- ' + inlineMd(li).trim()); }); }
                else if (tag === 'ol') { var nn = 1; c.querySelectorAll(':scope > li').forEach(function (li) { out.push((nn++) + '. ' + inlineMd(li).trim()); }); }
                else if (tag === 'blockquote' || cls === 'abstract' || cls === 'alert') out.push('> ' + inlineMd(c).trim());
                else if (tag === 'dl') {
                    Array.prototype.slice.call(c.children).forEach(function (n) {
                        var dt = n.tagName.toLowerCase();
                        if (dt === 'dt') out.push('**' + inlineMd(n).trim() + '**');
                        else if (dt === 'dd') out.push(': ' + inlineMd(n).trim());
                    });
                } else if (cls === 'faq-item') {
                    Array.prototype.slice.call(c.children).forEach(function (n) {
                        var q = n.getAttribute('class') === 'faq-q';
                        out.push(q ? '**' + inlineMd(n).trim() + '**' : inlineMd(n).trim());
                    });
                } else if (cls === 'code-block') {
                    out.push('```\n' + c.textContent + '\n```');
                } else if (tag === 'table') {
                    var rows = c.querySelectorAll('tr'); if (!rows.length) continue;
                    var header = [], i2;
                    var hc = rows[0].children;
                    for (i2 = 0; i2 < hc.length; i2++) header.push(inlineMd(hc[i2]).trim());
                    out.push('| ' + header.join(' | ') + ' |');
                    out.push('| ' + header.map(function () { return '---'; }).join(' | ') + ' |');
                    for (var r = 1; r < rows.length; r++) {
                        var row = [], rc = rows[r].children;
                        for (i2 = 0; i2 < rc.length; i2++) row.push(inlineMd(rc[i2]).trim());
                        out.push('| ' + row.join(' | ') + ' |');
                    }
                } else {
                    out.push(inlineMd(c).trim());
                }
                out.push('');
            }
            return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
        }

        function render() {
            if (document.activeElement === output) return; // не затираем ручную правку кода
            var clone = editor.cloneNode(true);
            cleanNode(clone);
            output.value = (mode === 'md') ? mdSerialize(clone) : serialize(clone);
        }
        var sync = render;

        // ---- панель по выделению ----
        function hideBubble() { bubble.style.display = 'none'; }
        function syncBubbleState() {
            var bold = false, ital = false;
            try { bold = document.queryCommandState('bold'); ital = document.queryCommandState('italic'); } catch (e) {}
            var cb = currentBlock();
            bubble.querySelector('[data-cmd="bold"]').classList.toggle('active', !!bold);
            bubble.querySelector('[data-cmd="italic"]').classList.toggle('active', !!ital);
            bubble.querySelector('[data-block="h2"]').classList.toggle('active', cb === 'h2');
            bubble.querySelector('[data-block="h3"]').classList.toggle('active', cb === 'h3');
        }
        function positionBubble() {
            var sel = window.getSelection();
            if (!sel || !sel.rangeCount || sel.isCollapsed) { hideBubble(); return; }
            var range = sel.getRangeAt(0);
            if (!editor.contains(range.commonAncestorContainer)) { hideBubble(); return; }
            var rect = range.getBoundingClientRect();
            if (!rect.width && !rect.height) { hideBubble(); return; }
            bubble.style.display = 'flex';
            syncBubbleState();
            var bw = bubble.offsetWidth, bh = bubble.offsetHeight;
            var top = rect.top + window.scrollY - bh - 8;
            var left = rect.left + window.scrollX + rect.width / 2 - bw / 2;
            left = Math.max(8, Math.min(left, window.scrollX + document.documentElement.clientWidth - bw - 8));
            if (top < window.scrollY + 4) { top = rect.bottom + window.scrollY + 8; }
            bubble.style.top = top + 'px';
            bubble.style.left = left + 'px';
        }
        document.addEventListener('selectionchange', function () { if (document.activeElement === editor) positionBubble(); });
        window.addEventListener('scroll', function () { if (bubble.style.display === 'flex') positionBubble(); }, true);
        window.addEventListener('resize', function () { if (bubble.style.display === 'flex') positionBubble(); });
        bubble.addEventListener('mousedown', function (e) { e.preventDefault(); });
        bubble.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cmd) exec(b.dataset.cmd);
            else if (b.dataset.block) setBlock(b.dataset.block);
            else if (b.dataset.fn === 'makeLink') makeLink();
            else if (b.dataset.fn === 'inlineCode') inlineCode();
            syncBubbleState();
        });

        // ---- верхний тулбар ----
        var toolbar = document.getElementById('toolbar');
        toolbar.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cmd) exec(b.dataset.cmd);
            else if (b.dataset.block) setBlock(b.dataset.block);
            else if (b.dataset.ins) { insertBlock(b.dataset.ins); closeMenu(); }
        });
        var blkbtn = document.getElementById('blkbtn'), blkmenu = document.getElementById('blkmenu');
        function closeMenu() { blkmenu.classList.remove('open'); }
        blkbtn.addEventListener('click', function (e) { e.stopPropagation(); blkmenu.classList.toggle('open'); });
        document.addEventListener('click', function (e) { if (!blkmenu.contains(e.target) && e.target !== blkbtn) closeMenu(); });

        // ---- умная вставка из Word ----
        editor.addEventListener('paste', function (e) {
            e.preventDefault();
            var data = (e.clipboardData || window.clipboardData);
            var text = data ? data.getData('text/plain') : '';
            if (!text) return;
            text = text.replace(/\r\n?/g, '\n');
            var blocks = text.split(/\n{2,}/).map(function (b) { return b.trim(); }).filter(Boolean);
            function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
            var html = blocks.map(function (b) { return '<p>' + esc(b).replace(/\n/g, '<br>') + '</p>'; }).join('');
            try { document.execCommand('insertHTML', false, html); } catch (err) {}
            sync();
        });
        editor.addEventListener('input', sync);

        // ---- панель кода ----
        var overlay = document.getElementById('codeOverlay'), panel = document.getElementById('codePanel');
        var applyBtn = document.getElementById('applyBtn');
        window.openCode = function () { render(); overlay.classList.add('open'); panel.classList.add('open'); };
        window.closeCode = function () { overlay.classList.remove('open'); panel.classList.remove('open'); };
        window.setMode = function (m) {
            mode = m;
            document.getElementById('mHtml').classList.toggle('active', m === 'html');
            document.getElementById('mMd').classList.toggle('active', m === 'md');
            applyBtn.style.display = (m === 'html') ? '' : 'none';
            render();
        };
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') window.closeCode(); });

        window.applyCode = function () {
            if (mode !== 'html') return;
            editor.innerHTML = output.value;
            var clone = editor.cloneNode(true); cleanNode(clone); output.value = serialize(clone);
            editor.focus();
        };
        window.copyOut = function (ev) {
            var ta = document.createElement('textarea'); ta.value = output.value;
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (e) {}
            document.body.removeChild(ta);
            if (ev && ev.target && ev.target.textContent) { var b = ev.target, o = b.textContent; b.textContent = 'Скопировано'; setTimeout(function () { b.textContent = o; }, 1500); }
        };
        window.downloadOut = function () {
            var ext = (mode === 'md') ? 'md' : 'html';
            var type = (mode === 'md') ? 'text/markdown' : 'text/html';
            var blob = new Blob([output.value], { type: type + ';charset=utf-8' });
            var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fragment.' + ext;
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(a.href);
        };
        window.clearEditor = function () { editor.innerHTML = ''; sync(); window.closeCode(); editor.focus(); };

        sync();
    })();
