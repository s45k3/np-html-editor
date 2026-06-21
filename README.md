# Визуальный редактор текста онлайн — форматирование в HTML (WYSIWYG)

> Бесплатный визуальный редактор текста онлайн: вставьте текст из Word, расставьте заголовки, выделите жирным и курсивом — на выходе чистый HTML или Markdown. WYSIWYG-редактор с просмотром и правкой кода, без регистрации.

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**▶ Use the free online tool: [Визуальный редактор текста онлайн — форматирование в HTML (WYSIWYG)](https://nepolyakov.ru/tools/html-editor)** — no install, runs in your browser.

This repository holds the open-source logic behind [Визуальный редактор текста онлайн — форматирование в HTML (WYSIWYG)](https://nepolyakov.ru/tools/html-editor), a free marketing-engineering tool by [Nikolai Polyakov](https://nepolyakov.ru/about).

## Reference implementation

The browser logic extracted from the live tool:

```js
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
            
// …see tool.js
```

## Related tools

- [All marketing engineering tools](https://nepolyakov.ru/tools/)
- [About the author](https://nepolyakov.ru/about) — Nikolai Polyakov

## License

[MIT](./LICENSE) © [Nikolai Polyakov](https://nepolyakov.ru)
