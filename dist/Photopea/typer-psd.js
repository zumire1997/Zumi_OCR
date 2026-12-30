'use strict';
      // ============================================================
      // .ASL BINARY STYLE EXPORTER & IMPORTER (Photopea / Photoshop!)
      // ============================================================
      function writeBE32(arr, val) { arr.push((val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255); }
      function writeBE16(arr, val) { arr.push((val >>> 8) & 255, val & 255); }
      function writeAscii(arr, str) { for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i) & 255); }
      function writeDoubleBE(arr, num) {
        const buf = new ArrayBuffer(8); new DataView(buf).setFloat64(0, num, false);
        const bytes = new Uint8Array(buf); for (let i = 0; i < 8; i++) arr.push(bytes[i]);
      }
      function writeUnicodeStr(arr, str) {
        writeBE32(arr, str.length + 1);
        for (let i = 0; i < str.length; i++) writeBE16(arr, str.charCodeAt(i));
        writeBE16(arr, 0);
      }
      function writeKey(arr, key) {
        if (key.length === 4) { writeBE32(arr, 0); writeAscii(arr, key); }
        else { writeBE32(arr, key.length); writeAscii(arr, key); }
      }
      function writeRgbColorObj(arr, hex) {
        const rgb = hexToRgbObj(hex);
        writeAscii(arr, 'Objc');
        writeUnicodeStr(arr, '');
        writeKey(arr, 'RGBC');
        writeBE32(arr, 3);
        writeKey(arr, 'Rd  '); writeAscii(arr, 'doub'); writeDoubleBE(arr, rgb.r);
        writeKey(arr, 'Grn '); writeAscii(arr, 'doub'); writeDoubleBE(arr, rgb.g);
        writeKey(arr, 'Bl  '); writeAscii(arr, 'doub'); writeDoubleBE(arr, rgb.b);
      }

      function buildPhotopeaAslBinary(stylesList) {
        const out = [];
        writeBE16(out, 2); // ASL version 2
        writeAscii(out, '8BSL');
        writeBE16(out, 3); // patterns section version 3
        writeBE32(out, 0); // 0 embedded patterns
        writeBE32(out, stylesList.length);

        for (const st of stylesList) {
          const fx = st.fx || makeDefaultFx();
          const body = [];
          // Descriptor header (version 16)
          writeBE32(body, 16);
          writeUnicodeStr(body, 'null');
          writeKey(body, 'null');
          writeBE32(body, 2); // Name + ID
          writeKey(body, 'Nm  '); writeAscii(body, 'TEXT'); writeUnicodeStr(body, st.name || 'Zumi Style');
          writeKey(body, 'Idnt'); writeAscii(body, 'TEXT'); writeUnicodeStr(body, st.id || uid('st'));

          // Second descriptor: Actual Style (`Styl` -> `documentMode` + `Lefx`)
          writeBE32(body, 16);
          writeUnicodeStr(body, '');
          writeKey(body, 'Styl');
          writeBE32(body, 1);

          // Lefx object
          writeKey(body, 'Lefx');
          writeAscii(body, 'Objc');
          writeUnicodeStr(body, '');
          writeKey(body, 'Lefx');

          const fxEntries = [];
          // Scale 100%
          fxEntries.push(() => { writeKey(body, 'Scl '); writeAscii(body, 'UntF'); writeAscii(body, '#Prc'); writeDoubleBE(body, 100); });

          if (st.strokeEnabled && st.strokeWidth > 0) {
            fxEntries.push(() => {
              writeKey(body, 'FrFX'); writeAscii(body, 'Objc'); writeUnicodeStr(body, ''); writeKey(body, 'FrFX');
              writeBE32(body, 5);
              writeKey(body, 'enab'); writeAscii(body, 'bool'); body.push(1);
              writeKey(body, 'Styl'); writeAscii(body, 'enum'); writeKey(body, 'FStl'); writeKey(body, 'OutF');
              writeKey(body, 'Md  '); writeAscii(body, 'enum'); writeKey(body, 'BlnM'); writeKey(body, 'Nrml');
              writeKey(body, 'Sz  '); writeAscii(body, 'UntF'); writeAscii(body, '#Pxl'); writeDoubleBE(body, st.strokeWidth);
              writeKey(body, 'Clr '); writeRgbColorObj(body, st.strokeColor);
            });
          }

          if (fx.gradEnabled) {
            fxEntries.push(() => {
              writeKey(body, 'GrFl'); writeAscii(body, 'Objc'); writeUnicodeStr(body, ''); writeKey(body, 'GrFl');
              writeBE32(body, 5);
              writeKey(body, 'enab'); writeAscii(body, 'bool'); body.push(1);
              writeKey(body, 'Md  '); writeAscii(body, 'enum'); writeKey(body, 'BlnM'); writeKey(body, 'Nrml');
              writeKey(body, 'Opct'); writeAscii(body, 'UntF'); writeAscii(body, '#Prc'); writeDoubleBE(body, 100);
              writeKey(body, 'Angl'); writeAscii(body, 'UntF'); writeAscii(body, '#Ang'); writeDoubleBE(body, fx.gradAngle || 90);
              writeKey(body, 'Type'); writeAscii(body, 'enum'); writeKey(body, 'GrdT'); writeKey(body, fx.gradType === 'radial' ? 'Rdl ' : 'Lnr ');
            });
          }

          if (fx.shadowEnabled) {
            fxEntries.push(() => {
              const dist = Math.hypot(fx.shadowX || 0, fx.shadowY || 0);
              writeKey(body, 'DrSh'); writeAscii(body, 'Objc'); writeUnicodeStr(body, ''); writeKey(body, 'DrSh');
              writeBE32(body, 6);
              writeKey(body, 'enab'); writeAscii(body, 'bool'); body.push(1);
              writeKey(body, 'Md  '); writeAscii(body, 'enum'); writeKey(body, 'BlnM'); writeKey(body, 'Mltp');
              writeKey(body, 'Clr '); writeRgbColorObj(body, fx.shadowColor);
              writeKey(body, 'Opct'); writeAscii(body, 'UntF'); writeAscii(body, '#Prc'); writeDoubleBE(body, fx.shadowOpacity ?? 75);
              writeKey(body, 'Dstn'); writeAscii(body, 'UntF'); writeAscii(body, '#Pxl'); writeDoubleBE(body, dist);
              writeKey(body, 'blur'); writeAscii(body, 'UntF'); writeAscii(body, '#Pxl'); writeDoubleBE(body, fx.shadowBlur || 8);
            });
          }

          if (fx.glowEnabled) {
            fxEntries.push(() => {
              writeKey(body, 'OrGl'); writeAscii(body, 'Objc'); writeUnicodeStr(body, ''); writeKey(body, 'OrGl');
              writeBE32(body, 4);
              writeKey(body, 'enab'); writeAscii(body, 'bool'); body.push(1);
              writeKey(body, 'Md  '); writeAscii(body, 'enum'); writeKey(body, 'BlnM'); writeKey(body, 'Scrn');
              writeKey(body, 'Clr '); writeRgbColorObj(body, fx.glowColor);
              writeKey(body, 'blur'); writeAscii(body, 'UntF'); writeAscii(body, '#Pxl'); writeDoubleBE(body, fx.glowBlur || 14);
            });
          }

          writeBE32(body, fxEntries.length);
          fxEntries.forEach(fn => fn());

          // Style block length (padded to 4-byte boundary)
          while (body.length % 4 !== 0) body.push(0);
          writeBE32(out, body.length);
          for (let i = 0; i < body.length; i++) out.push(body[i]);
        }
        return new Uint8Array(out);
      }

      // Best-effort Photopea/Photoshop .ASL binary parser (extracts style names + RGB colors for Stroke/Shadow/Glow)
      function parseAslBinaryBestEffort(buffer, filename) {
        const view = new DataView(buffer);
        const bytes = new Uint8Array(buffer);
        const ascii = Array.from(bytes.slice(0, Math.min(bytes.length, 65536))).map(b => (b >= 32 && b < 127) ? String.fromCharCode(b) : '.').join('');
        if (!ascii.includes('8BSL')) throw new Error('El archivo no tiene firma .ASL válida (8BSL).');

        const imported = [];
        const folderId = ensureFolder(`Importado: ${filename.replace(/\.asl$/i, '')}`);
        const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

        // Scan for UTF-16BE style names after `Nm  TEXT` and nearby `FrFX`, `DrSh`, `OrGl`, `GrFl`
        let pos = 0;
        const readStr4 = (p) => String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
        const nameOffsets = [];
        for (let i = 0; i < bytes.length - 12; i++) {
          if (readStr4(i) === 'Nm  ' && readStr4(i + 4) === 'TEXT') nameOffsets.push(i);
        }

        if (nameOffsets.length === 0) {
          imported.push(cloneStyle({
            ...BASE_TOOL_STYLE, id: uid('asl'), folderId, name: filename.replace(/\.asl$/i, ''), prefix: '', mode: 'floating'
          }));
        } else {
          nameOffsets.forEach((off, idx) => {
            const end = idx + 1 < nameOffsets.length ? nameOffsets[idx + 1] : bytes.length;
            const len = view.getUint32(off + 8, false);
            let name = '';
            for (let k = 0; k < Math.min(len, 40); k++) {
              const ch = view.getUint16(off + 12 + k * 2, false);
              if (ch > 0) name += String.fromCharCode(ch);
            }
            name = name.trim() || `Estilo ASL ${idx + 1}`;
            const chunk = new Uint8Array(buffer, off, Math.min(end - off, 16384));
            const chunkView = new DataView(buffer, off, chunk.length);

            const findMarker = (tag) => {
              for (let p = 0; p < chunk.length - 4; p++) {
                if (chunk[p] === tag.charCodeAt(0) && chunk[p+1] === tag.charCodeAt(1) && chunk[p+2] === tag.charCodeAt(2) && chunk[p+3] === tag.charCodeAt(3)) return p;
              }
              return -1;
            };
            const extractRgbNear = (startPos) => {
              if (startPos < 0) return null;
              for (let p = startPos; p < Math.min(chunk.length - 40, startPos + 450); p++) {
                if (chunk[p]===82 && chunk[p+1]===100 && chunk[p+2]===32 && chunk[p+3]===32 && chunk[p+4]===100 && chunk[p+5]===111) {
                  const r = chunkView.getFloat64(p + 8, false);
                  // Locate Grn & Bl
                  let g = 0, b = 0;
                  for (let q = p + 16; q < Math.min(chunk.length - 16, p + 90); q++) {
                    if (chunk[q]===71 && chunk[q+1]===114 && chunk[q+2]===110) g = chunkView.getFloat64(q + 8, false);
                    if (chunk[q]===66 && chunk[q+1]===108 && chunk[q+2]===32) b = chunkView.getFloat64(q + 8, false);
                  }
                  return rgbHex(r, g, b);
                }
              }
              return null;
            };

            const frPos = findMarker('FrFX');
            const drPos = findMarker('DrSh');
            const orPos = findMarker('OrGl');
            const grPos = findMarker('GrFl');

            const strokeCol = extractRgbNear(frPos) || '#111116';
            const shadowCol = extractRgbNear(drPos) || '#000000';
            const glowCol = extractRgbNear(orPos) || '#c084fc';
            const gradCol = extractRgbNear(grPos) || '#ff3b2f';

            imported.push(cloneStyle({
              ...state.toolStyle,
              id: uid('asl'), folderId, name, prefix: '',
              dot: grPos >= 0 ? gradCol : (orPos >= 0 ? glowCol : strokeCol),
              strokeEnabled: frPos >= 0, strokeColor: strokeCol, strokeWidth: frPos >= 0 ? 5 : 4,
              fx: makeDefaultFx({
                gradEnabled: grPos >= 0, gradColor1: gradCol, gradColor2: '#ffd22e',
                shadowEnabled: drPos >= 0, shadowColor: shadowCol,
                glowEnabled: orPos >= 0, glowColor: glowCol
              })
            }));
          });
        }
        return imported;
      }

      function ensureFolder(name) {
        const existing = state.styleFolders.find(f => f.name.toLowerCase() === name.toLowerCase());
        if (existing) return existing.id;
        const id = uid('folder');
        state.styleFolders.push({ id, name, collapsed: false });
        return id;
      }

      // ============================================================
      // JSON OCR PARSER + EXPORT (LOSSY + PSD WITH WATERMARK!)
      // ============================================================
      function normalizeSingleOcrList(arr, imgW, imgH) {
        const legacyAlias = { '1': 'D', '2': 'P', '3': 'N', '6': 'O', b: 'D' };
        const prefixToDefaultStyle = {
          D: 'dialogo', P: 'pensamiento', N: 'narracion', C: 'narracion',
          G: 'grito', E: 'grito', O: 'sfx', SFX: 'sfx',
          F: 'flotante', M: 'flotante', S: 'flotante', H: 'flotante', T: 'flotante', U: 'flotante',
          TEL: 'celular'
        };
        const prefixToDefaultMode = {
          D: 'bubble', P: 'bubble', G: 'bubble', E: 'bubble',
          C: 'narration', N: 'narration',
          O: 'floating', SFX: 'floating', S: 'floating', M: 'floating', H: 'floating', T: 'floating', F: 'floating', U: 'floating',
          TEL: 'perspective'
        };
        const out = [];
        for (let idx = 0; idx < arr.length; idx++) {
          const entry = arr[idx];
          if (!entry || typeof entry !== 'object') continue;
          const boxSrc = entry.typeRect || entry.box || entry.bbox || entry.rect || entry.coords || entry;
          let x = Number(boxSrc.x ?? boxSrc.left ?? (Array.isArray(boxSrc) ? boxSrc[0] : 0));
          let y = Number(boxSrc.y ?? boxSrc.top ?? (Array.isArray(boxSrc) ? boxSrc[1] : 0));
          let w = Number(boxSrc.w ?? boxSrc.width ?? (Array.isArray(boxSrc) ? boxSrc[2] : 160));
          let h = Number(boxSrc.h ?? boxSrc.height ?? (Array.isArray(boxSrc) ? boxSrc[3] : 90));
          if (!isFinite(x)) x = 0; if (!isFinite(y)) y = 0;
          if (!isFinite(w) || w <= 0) w = 160; if (!isFinite(h) || h <= 0) h = 80;
          if (x < 0) x = 0; if (y < 0) y = 0;
          if (w > 0 && w <= 1.05 && h > 0 && h <= 1.05 && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
            x *= imgW; y *= imgH; w *= imgW; h *= imgH;
          }
          const pickText = [
            entry.final_translation, entry.translation, entry.trad, entry.translated,
            entry.t_text, entry.text, entry.texto, entry.es, entry.ocr
          ].find(v => typeof v === 'string' && v.trim().length > 0);
          if (!pickText) continue; // Skip truly empty boxes (e.g. blank gemido boxes)
          const rawTxt = String(pickText).replace(/^\uFEFF?_{4,}\s*/, '').trim();
          const rawSign = (entry.sign !== undefined && entry.sign !== null) ? String(entry.sign).trim() : '';
          const explicitCode = String(entry.prefix || entry.profile || rawSign || '').trim();

          // If JSON already supplies prefix/profile/sign, do NOT run prefix-chopping on rawTxt!
          const parsedLine = explicitCode ? { text: rawTxt, matchedStyleId: null, matchedPrefix: '' } : parseLineWithPrefix(rawTxt);
          const rawUp = explicitCode.replace(/[:：]$/, '').toUpperCase();
          const canUseLegacyAlias = !entry.prefix && !entry.profile && rawSign && legacyAlias[rawSign.toLowerCase()];
          const aliasUp = canUseLegacyAlias ? String(legacyAlias[rawSign.toLowerCase()]).toUpperCase() : '';

          // Priority: 1) exact raw prefix in ACTIVE folder (e.g. Atelier '1' -> Dialogo, 'd' -> Sistemas),
          // 2) legacy alias in ACTIVE folder (e.g. Zumi Scan '1' -> 'D'),
          // 3) exact raw prefix globally, 4) legacy alias globally.
          let matchedStyle = null;
          let matchedViaAlias = false;
          if (rawUp) {
            matchedStyle = findStyleByPrefixCode(rawUp, true);
            if (!matchedStyle && aliasUp) {
              matchedStyle = findStyleByPrefixCode(aliasUp, true);
              if (matchedStyle) matchedViaAlias = true;
            }
            if (!matchedStyle) {
              matchedStyle = findStyleByPrefixCode(rawUp, false);
            }
            if (!matchedStyle && aliasUp) {
              matchedStyle = findStyleByPrefixCode(aliasUp, false);
              if (matchedStyle) matchedViaAlias = true;
            }
          }
          let matchedPrefix = parsedLine.matchedPrefix || rawUp || '';
          let matchedStyleId = matchedStyle ? matchedStyle.id : null;
          if (!matchedStyleId && parsedLine.matchedStyleId) {
            matchedStyleId = parsedLine.matchedStyleId;
            matchedStyle = state.styles.find(st => st.id === matchedStyleId) || null;
          }
          if (!matchedStyleId && (entry.styleId || entry.style)) {
            const rawId = entry.styleId || entry.style;
            const foundById = state.styles.find(st => st.id === rawId);
            if (foundById) {
              matchedStyle = foundById;
              matchedStyleId = foundById.id;
            }
          }
          if (!matchedStyleId && !rawUp) {
            const defDialog = getDefaultDialogStyleInActiveFolder();
            if (defDialog) {
              matchedStyle = defDialog;
              matchedStyleId = defDialog.id;
            }
          }
          const modeCode = matchedViaAlias ? aliasUp : rawUp;
          const inferredMode = entry.mode || (matchedStyle && matchedStyle.mode) || (modeCode ? prefixToDefaultMode[modeCode] : null) || null;
          out.push({
            x: Math.round(x), y: Math.round(y), w: Math.max(24, Math.round(w)), h: Math.max(20, Math.round(h)),
            rawText: rawTxt, text: parsedLine.text,
            mode: inferredMode,
            styleId: matchedStyleId,
            prefix: matchedPrefix,
            rotation: entry.rotation || 0
          });
        }
        return out;
      }

      function normalizeOcrJson(raw) {
        let parsed = typeof raw === 'string' ? JSON.parse(raw.replace(/^\uFEFF/, '')) : raw;
        // 1) Top-level array of page objects (Zumi OCR standard export: [{ page_index, filename, width, height, boxes: [...] }, ...])
        if (Array.isArray(parsed) && parsed.length > 0 && parsed.some(p => p && typeof p === 'object' && (Array.isArray(p.boxes) || Array.isArray(p.bubbles) || Array.isArray(p.regions)))) {
          return {
            multiPage: true,
            pages: parsed.map((pg, idx) => ({
              pageIndexHint: (pg.page_index !== undefined && pg.page_index !== null) ? Number(pg.page_index) - 1 : idx,
              filename: pg.filename || pg.name || `Página ${idx + 1}`,
              width: Number(pg.width) || state.imgWidth,
              height: Number(pg.height) || state.imgHeight,
              items: normalizeSingleOcrList(pg.boxes || pg.bubbles || pg.regions || [], Number(pg.width) || state.imgWidth, Number(pg.height) || state.imgHeight)
            }))
          };
        }
        // 2) Wrapped object with { pages: [...] }
        if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          return {
            multiPage: true,
            pages: parsed.pages.map((pg, idx) => ({
              pageIndexHint: (pg.page_index !== undefined && pg.page_index !== null) ? Number(pg.page_index) - 1 : idx,
              filename: pg.filename || pg.name || `Página ${idx + 1}`,
              width: Number(pg.width) || state.imgWidth,
              height: Number(pg.height) || state.imgHeight,
              items: normalizeSingleOcrList(pg.boxes || pg.bubbles || pg.regions || [], Number(pg.width) || state.imgWidth, Number(pg.height) || state.imgHeight)
            }))
          };
        }
        // 3) Flat single-page array or { boxes / bubbles / items }
        let arr = [];
        if (Array.isArray(parsed)) arr = parsed;
        else if (parsed && typeof parsed === 'object') {
          arr = parsed.bubbles || parsed.boxes || parsed.regions || parsed.items || parsed.detections || parsed.lines || [];
        }
        if (!Array.isArray(arr) || arr.length === 0) throw new Error('No se encontró una lista de coordenadas válida.');
        const normalized = normalizeSingleOcrList(arr, state.imgWidth, state.imgHeight);
        if (!normalized.length) throw new Error('Las cajas encontradas no tienen texto para colocar.');
        return normalized;
      }

      function loadOcrItems(items, autoPlace = true) {
        const pageIdx = Math.max(0, state.activePageIndex);
        // Replace OCR lines for the active page while keeping other pages intact
        const otherLines = state.scriptLines.filter(l => l.pageIndex !== pageIdx);
        const newLines = [
          { id: uid('line'), type: 'page', pageNumber: pageIdx + 1, pageIndex: pageIdx, text: `Page ${pageIdx + 1}`, rawText: `Page ${pageIdx + 1}`, ocrBox: null },
          ...items.map((it) => ({
            id: uid('line'), type: 'line', pageIndex: pageIdx,
            rawText: it.rawText || it.text || '', text: it.text || '',
            ocrBox: (it.x !== undefined && it.y !== undefined && it.w && it.h) ? { x: it.x, y: it.y, w: it.w, h: it.h } : null,
            modeHint: it.mode || null, styleId: it.styleId || null, prefix: it.prefix || '', rotationHint: it.rotation || 0
          }))
        ];
        state.scriptLines = otherLines.length ? otherLines.concat(newLines) : newLines;
        state.activeLineIndex = state.scriptLines.findIndex(l => l.type === 'line' && l.pageIndex === pageIdx);
        if (state.activeLineIndex < 0) state.activeLineIndex = 0;

        if (state.pages.length === 0) {
          state.pendingAutoPlaceOcr = !!autoPlace;
          syncAllUI(); render();
          showToast(`JSON OCR cargado (${items.length} globos). Ahora carga tus imágenes limpias${autoPlace ? ' y se colocarán automáticamente' : ''}.`, 'success');
          return;
        }
        if (autoPlace) autoPlaceAllFromOcr(false);
        else { pushHistory('Cargar JSON OCR'); syncAllUI(); render(); }
      }

      // ============================================================
      // HISTORY, LOSSY EXPORT & PSD EXPORT
      // ============================================================
      function cloneLayersSnapshotFrom(layerList) {
        return (layerList || []).map(l => ({
          id: l.id, kind: l.kind || 'text', wmKind: l.wmKind || null, assetId: l.assetId || null,
          wmScale: l.wmScale ?? null, wmOpacity: l.wmOpacity ?? null, wmBlend: l.wmBlend || 'source-over',
          lineIndex: l.lineIndex, text: l.text, mode: l.mode,
          seedX: l.seedX, seedY: l.seedY, ocrBox: l.ocrBox ? { ...l.ocrBox } : null,
          manualWidth: l.manualWidth || null, manualHeight: l.manualHeight || null,
          x: l.x, y: l.y, w: l.w, h: l.h, offsetX: l.offsetX, offsetY: l.offsetY,
          visible: l.visible, locked: l.locked, perspectiveEnabled: !!l.perspectiveEnabled,
          quad: l.quad ? l.quad.map(p => ({ ...p })) : null,
          richSpans: Array.isArray(l.richSpans) && l.richSpans.length ? l.richSpans.map(sp => ({ ...sp })) : [],
          maskStrokes: cloneMaskStrokes(l.maskStrokes),
          transform: makeDefaultTransform(l.transform || {}), style: cloneStyle(l.style)
        }));
      }

      function cloneLayersSnapshot() {
        return cloneLayersSnapshotFrom(state.layers);
      }

      function pushHistory(label) {
        if (state.historyIndex < state.history.length - 1) state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push({ label, layers: cloneLayersSnapshot(), selectedLayerId: state.selectedLayerId });
        if (state.history.length > 35) state.history.shift();
        state.historyIndex = state.history.length - 1;
        saveActivePageState();
        renderHistoryUI();
        scheduleSessionAutoSave();
      }

      function restoreHistory(idx) {
        if (idx < 0 || idx >= state.history.length) return;
        state.historyIndex = idx;
        const snap = state.history[idx];
        state.layers = snap.layers.map(l => {
          const rebuilt = {
            ...l, style: cloneStyle(l.style), transform: makeDefaultTransform(l.transform || {}),
            ocrBox: l.ocrBox ? { ...l.ocrBox } : null, quad: l.quad ? l.quad.map(p => ({ ...p })) : null,
            geometry: null, layout: null, renderCache: null
          };
          if (!isWatermarkLayer(rebuilt)) computeLayerLayout(rebuilt, !rebuilt.quad && rebuilt.mode === 'bubble');
          return rebuilt;
        });
        state.selectedLayerId = snap.selectedLayerId;
        saveActivePageState();
        syncAllUI(); render();
        scheduleSessionAutoSave();
      }

      function renderFlattenedCanvas(maxWidth = 0) {
        const src = document.createElement('canvas');
        src.width = state.imgWidth; src.height = state.imgHeight;
        const sc = src.getContext('2d');
        if (state.bgCanvas) sc.drawImage(state.bgCanvas, 0, 0);
        for (const layer of state.layers) drawLayerOnContext(sc, layer);

        if (maxWidth > 0 && state.imgWidth > maxWidth) {
          const out = document.createElement('canvas');
          out.width = maxWidth; out.height = Math.round(state.imgHeight * (maxWidth / state.imgWidth));
          const oc = out.getContext('2d');
          oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
          oc.drawImage(src, 0, 0, out.width, out.height);
          return out;
        }
        return src;
      }

      function canvasToBlobAsync(cv, mime, quality) {
        return new Promise((resolve) => cv.toBlob((blob) => resolve(blob), mime, quality));
      }

      async function encodeWithLossyOptions(mime, qualityPct, maxWidth, useTargetKb, targetMaxKb) {
        const cv = renderFlattenedCanvas(maxWidth);
        if (mime === 'image/png') return { blob: await canvasToBlobAsync(cv, 'image/png', 1), width: cv.width, height: cv.height, usedQuality: 100 };
        if (!useTargetKb) return { blob: await canvasToBlobAsync(cv, mime, clamp(qualityPct / 100, 0.1, 1)), width: cv.width, height: cv.height, usedQuality: qualityPct };
        const limitBytes = Math.max(20, targetMaxKb) * 1024;
        let lo = 18, hi = 98, bestBlob = null, bestQ = 18;
        for (let iter = 0; iter < 6; iter++) {
          const mid = Math.round((lo + hi) / 2);
          const b = await canvasToBlobAsync(cv, mime, mid / 100);
          if (!b) break;
          if (b.size <= limitBytes) { bestBlob = b; bestQ = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (!bestBlob) { bestBlob = await canvasToBlobAsync(cv, mime, 0.25); bestQ = 25; }
        return { blob: bestBlob, width: cv.width, height: cv.height, usedQuality: bestQ };
      }

      async function refreshExportEstimate() {
        const mime = $('selExportFormat').value, maxW = Number($('selExportResize').value) || 0;
        const q = Number($('rngExportQuality').value) || 85, useTarget = $('chkTargetMaxKb').checked, targetKb = Number($('inpTargetMaxKb').value) || 250;
        $('lblExportQuality').textContent = mime === 'image/png' ? 'Lossless' : `${q}%`;
        $('rngExportQuality').disabled = (mime === 'image/png' || useTarget);
        $('lblExportEstSize').textContent = 'Calculando...';
        const cv = renderFlattenedCanvas(maxW);
        $('lblExportDims').textContent = `${cv.width}×${cv.height}`;
        const pngRef = await canvasToBlobAsync(cv, 'image/png', 1);
        state.lastPngEstimateBytes = pngRef ? pngRef.size : 0;
        const res = await encodeWithLossyOptions(mime, q, maxW, useTarget, targetKb);
        if (res.blob) {
          $('lblExportEstSize').textContent = formatBytes(res.blob.size) + (useTarget && mime !== 'image/png' ? ` (Q${res.usedQuality}%)` : '');
          if (state.lastPngEstimateBytes > 0) {
            const pct = Math.round((1 - res.blob.size / state.lastPngEstimateBytes) * 100);
            $('lblExportSavings').textContent = pct > 0 ? `−${pct}%` : '0%';
          }
        }
      }

      function sanitizeExportStem(raw, fallback = 'pagina') {
        const cleaned = String(raw || '')
          .trim()
          .replace(/\.(jpg|jpeg|webp|png|psd|zip)$/i, '')
          .replace(/[\\/:*?"<>|]+/g, '_')
          .trim();
        return cleaned || fallback;
      }

      async function runOptimizedExport() {
        const mime = $('selExportFormat').value;
        const defaultStem = sanitizeExportStem((state.imageName || 'pagina').replace(/\.[^.]+$/, ''), 'pagina');
        const customStem = sanitizeExportStem($('inpSingleExportName')?.value, defaultStem);

        if (mime === 'application/x-photoshop') {
          $('exportModal').classList.remove('open');
          await exportPsd(customStem);
          return;
        }

        const maxW = Number($('selExportResize').value) || 0;
        const q = Number($('rngExportQuality').value) || 85, useTarget = $('chkTargetMaxKb').checked, targetKb = Number($('inpTargetMaxKb').value) || 250;
        const res = await encodeWithLossyOptions(mime, q, maxW, useTarget, targetKb);
        if (!res.blob) { showToast('No se pudo exportar la imagen.', 'error'); return; }
        const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
        const outName = `${customStem}.${ext}`;
        $('exportModal').classList.remove('open');
        const dl = await downloadBlob(res.blob, outName);
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Exportado ${outName} (${formatBytes(res.blob.size)}, Q${res.usedQuality}%).`, 'success');
        }
      }

      function hexToRgbObj(hex) {
        const clean = (hex || '#000000').replace('#', '');
        const num = parseInt(clean.length === 3 ? clean.split('').map(ch => ch + ch).join('') : clean, 16);
        return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
      }

      function mapToPostScriptFontName(style) {
        const base = style.fontFamily.replace(/\s+/g, '');
        if (style.bold && style.italic) return base + '-BoldItalic';
        if (style.bold) return base + '-Bold';
        if (style.italic) return base + '-Italic';
        return base + '-Regular';
      }

      function renderSingleLayerCanvas(layer) {
        const ox = layer.offsetX || 0, oy = layer.offsetY || 0, fx = layer.style.fx || makeDefaultFx();
        const pad = Math.ceil((layer.style.strokeEnabled ? layer.style.strokeWidth * 2.5 : 0) + (fx.glowEnabled ? fx.glowBlur * 1.6 : 0) + (fx.shadowEnabled ? Math.max(Math.abs(fx.shadowX), Math.abs(fx.shadowY)) + fx.shadowBlur : 0) + 40);
        let minX, minY, maxX, maxY;
        if (layer.perspectiveEnabled && layer.quad) {
          const xs = layer.quad.map(p => p.x + ox), ys = layer.quad.map(p => p.y + oy);
          minX = Math.min(...xs) - pad; minY = Math.min(...ys) - pad; maxX = Math.max(...xs) + pad; maxY = Math.max(...ys) + pad;
        } else {
          const bx = Math.min(layer.x, layer.layout.bbox.x) + ox, by = Math.min(layer.y, layer.layout.bbox.y) + oy;
          const br = Math.max(layer.x + layer.w, layer.layout.bbox.x + layer.layout.bbox.w) + ox, bb = Math.max(layer.y + layer.h, layer.layout.bbox.y + layer.layout.bbox.h) + oy;
          const diag = Math.hypot(br - bx, bb - by) * 0.35;
          minX = bx - pad - diag; minY = by - pad - diag; maxX = br + pad + diag; maxY = bb + pad + diag;
        }
        const left = clamp(Math.floor(minX), 0, state.imgWidth - 2), top = clamp(Math.floor(minY), 0, state.imgHeight - 2);
        const right = clamp(Math.ceil(maxX), left + 2, state.imgWidth), bottom = clamp(Math.ceil(maxY), top + 2, state.imgHeight);
        const lc = document.createElement('canvas'); lc.width = Math.max(2, right - left); lc.height = Math.max(2, bottom - top);
        const lctx = lc.getContext('2d'); lctx.save(); lctx.translate(-left, -top); drawLayerOnContext(lctx, layer); lctx.restore();
        return { left, top, canvas: lc };
      }

      function buildPsdBufferForCurrentPage() {
        if (typeof window.agPsd === 'undefined' || !window.agPsd.writePsd) {
          throw new Error('ag-psd requiere conexión a internet para generar .PSD.');
        }
        for (const layer of state.layers) {
          if (!isWatermarkLayer(layer) && (!layer.layout || !layer.layout.lines)) {
            computeLayerLayout(layer, false);
          }
        }
        const compositeCanvas = renderFlattenedCanvas(0);
        const children = [];
        const psdPatterns = [];
        const psdPatternCache = new Map();
        if (state.bgCanvas) children.push({ name: 'Background', left: 0, top: 0, canvas: state.bgCanvas });

        const blendToPsd = { 'source-over': 'normal', multiply: 'multiply', overlay: 'overlay', screen: 'screen' };
        const registerPsdPattern = (fx) => {
          if (!fx || !fx.patternEnabled) return null;
          const tile = getPatternTileCanvas(fx);
          if (!tile) return null;
          const rawW = tile.naturalWidth || tile.width || 0;
          const rawH = tile.naturalHeight || tile.height || 0;
          if (rawW < 2 || rawH < 2) return null;
          const key = `${fx.patternId || 'pat'}|${fx.patternColor || ''}|${fx.patternCustomDataUrl ? fx.patternCustomDataUrl.slice(0, 48) : ''}`;
          if (psdPatternCache.has(key)) return psdPatternCache.get(key);
          const maxDim = 512;
          const scaleDown = Math.max(rawW, rawH) > maxDim ? (maxDim / Math.max(rawW, rawH)) : 1;
          const pw = Math.max(4, Math.round(rawW * scaleDown));
          const ph = Math.max(4, Math.round(rawH * scaleDown));
          const tmp = document.createElement('canvas');
          tmp.width = pw; tmp.height = ph;
          const tctx = tmp.getContext('2d');
          tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
          tctx.drawImage(tile, 0, 0, pw, ph);
          const rgba = new Uint8Array(tctx.getImageData(0, 0, pw, ph).data);
          const patId = `zumi-pat-${psdPatterns.length + 1}-${Math.random().toString(36).slice(2, 8)}`;
          const patName = `Zumi_${fx.patternId || 'Motivo'}_${psdPatterns.length + 1}`;
          psdPatterns.push({ id: patId, name: patName, bounds: { x: 0, y: 0, w: pw, h: ph }, data: rgba });
          const hiBase = tile._hiDpiScale ? tile._hiDpiScale : (rawW >= 900 ? 0.45 : (rawW >= 500 ? 0.65 : 1));
          const ref = { id: patId, name: patName, baseScale: hiBase / scaleDown };
          psdPatternCache.set(key, ref);
          return ref;
        };

        for (const layer of state.layers) {
          if (isWatermarkLayer(layer)) {
            const ox = layer.offsetX || 0, oy = layer.offsetY || 0;
            const pad = Math.ceil(Math.hypot(layer.w, layer.h) * 0.25) + 12;
            const left = clamp(Math.floor(layer.x + ox - pad), 0, state.imgWidth - 2);
            const top = clamp(Math.floor(layer.y + oy - pad), 0, state.imgHeight - 2);
            const right = clamp(Math.ceil(layer.x + ox + layer.w + pad), left + 2, state.imgWidth);
            const bottom = clamp(Math.ceil(layer.y + oy + layer.h + pad), top + 2, state.imgHeight);
            const wmC = document.createElement('canvas');
            wmC.width = Math.max(2, right - left); wmC.height = Math.max(2, bottom - top);
            const wctx = wmC.getContext('2d');
            wctx.save(); wctx.translate(-left, -top);
            const savedOp = layer.wmOpacity, savedBl = layer.wmBlend;
            layer.wmOpacity = 100; layer.wmBlend = 'source-over';
            drawWatermarkLayerOnContext(wctx, layer);
            layer.wmOpacity = savedOp; layer.wmBlend = savedBl;
            wctx.restore();
            children.push({
              name: layer.text || (layer.wmKind === 'banner' ? 'Banner Zumi' : 'Logo Zumi'),
              left, top,
              opacity: clamp((layer.wmOpacity ?? 88) / 100, 0.05, 1),
              blendMode: blendToPsd[layer.wmBlend] || 'normal',
              hidden: !layer.visible,
              canvas: wmC
            });
            continue;
          }
          if (!layer.layout || !layer.layout.lines.length) continue;
          const s = layer.style, fx = s.fx || makeDefaultFx(), tr = layer.transform || makeDefaultTransform();
          const ox = layer.offsetX || 0, oy = layer.offsetY || 0;

          if (layer.mode === 'narration' && s.boxBgEnabled && !layer.perspectiveEnabled) {
            const bgC = document.createElement('canvas'); bgC.width = Math.max(2, Math.round(layer.w)); bgC.height = Math.max(2, Math.round(layer.h));
            const bctx = bgC.getContext('2d'); bctx.fillStyle = s.boxBgColor || '#ffffff'; bctx.fillRect(0, 0, bgC.width, bgC.height);
            children.push({ name: `Fondo — ${layer.text.slice(0, 18)}`, left: Math.round(layer.x + ox), top: Math.round(layer.y + oy), hidden: !layer.visible, canvas: bgC });
          }

          const rasterPreview = renderSingleLayerCanvas(layer);
          const psdLayer = {
            name: layer.text.replace(/\s+/g, ' ').slice(0, 32) || 'Texto',
            hidden: !layer.visible, left: rasterPreview.left, top: rasterPreview.top, canvas: rasterPreview.canvas
          };

          if (!layer.perspectiveEnabled) {
            const wrappedText = layer.layout.lines.map(l => l.text).join('\n');
            const firstLine = layer.layout.lines[0];
            const cx = layer.layout.bbox.x + layer.layout.bbox.w / 2;
            const cy = layer.layout.bbox.y + layer.layout.bbox.h / 2;
            const rad = (tr.rotation || 0) * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
            const kx = Math.tan((tr.skewX || 0) * Math.PI / 180);
            const ky = Math.tan((tr.skewY || 0) * Math.PI / 180);
            const sx = (tr.scaleX || 100) / 100, sy = (tr.scaleY || 100) / 100;
            const mA = (cos - sin * ky) * sx;
            const mB = (sin + cos * ky) * sx;
            const mC = (cos * kx - sin) * sy;
            const mD = (sin * kx + cos) * sy;
            const dx0 = firstLine.x - cx, dy0 = firstLine.baselineY - cy;
            const tx = (cx + ox) + mA * dx0 + mC * dy0;
            const ty = (cy + oy) + mB * dx0 + mD * dy0;

            const trackingPs = Math.round(((Number(s.letterSpacing) || 0) / Math.max(1, layer.layout.fontSize)) * 1000);
            const baseShiftPs = Number(s.baselineShift) || 0;

            psdLayer.text = {
              text: wrappedText,
              transform: [mA, mB, mC, mD, tx, ty],
              antiAlias: 'smooth',
              style: {
                font: { name: mapToPostScriptFontName(s) }, fontSize: layer.layout.fontSize, leading: layer.layout.lineHeightPx,
                autoLeading: false, fauxBold: Boolean(s.bold), fauxItalic: Boolean(s.italic),
                tracking: trackingPs, baselineShift: baseShiftPs,
                fillColor: hexToRgbObj(fx.gradEnabled ? fx.gradColor1 : s.color)
              },
              paragraphStyle: { justification: normalizeAlign(s.align) }
            };
            if (s.warp && s.warp.type !== 'none') {
              const flipBend = (s.warp.type === 'flag' || s.warp.type === 'wave');
              psdLayer.text.warp = {
                style: s.warp.type,
                value: flipBend ? -(s.warp.bend || 0) : (s.warp.bend || 0),
                perspective: s.warp.distH || 0,
                perspectiveOther: s.warp.distV || 0,
                rotate: 'horizontal'
              };
            }
            const makePsdGrad = (c1, c2, name = 'ZumiGrad') => ({
              name, type: 'solid', smoothness: 1,
              colorStops: [{ color: hexToRgbObj(c1), location: 0, midpoint: 0.5 }, { color: hexToRgbObj(c2), location: 1, midpoint: 0.5 }],
              opacityStops: [{ opacity: 1, location: 0, midpoint: 0.5 }, { opacity: 1, location: 1, midpoint: 0.5 }]
            });
            const ztToPsAngle = (deg) => {
              let a = Math.round(90 - (Number(deg ?? 90)));
              while (a > 180) a -= 360;
              while (a < -180) a += 360;
              return a;
            };
            const effects = {};
            const strokesArr = [];
            const s1W = (s.strokeEnabled && Number(s.strokeWidth) > 0) ? Number(s.strokeWidth) : 0;
            const s2W = (fx.stroke2Enabled && Number(fx.stroke2Width) > 0) ? Number(fx.stroke2Width) : 0;
            if (s1W > 0) {
              if (fx.strokeGradEnabled) {
                strokesArr.push({
                  enabled: true, size: { units: 'Pixels', value: s1W }, position: 'outside', blendMode: 'normal', opacity: 1, overprint: false,
                  fillType: 'gradient', type: 'linear', angle: ztToPsAngle(fx.strokeGradAngle ?? 90), scale: 1, align: true,
                  gradient: makePsdGrad(fx.strokeGradColor1, fx.strokeGradColor2, 'ZumiStroke1')
                });
              } else {
                strokesArr.push({
                  enabled: true, size: { units: 'Pixels', value: s1W }, position: 'outside', blendMode: 'normal', opacity: 1, overprint: false,
                  fillType: 'color', color: hexToRgbObj(s.strokeColor)
                });
              }
            }
            if (s2W > 0) {
              if (fx.stroke2GradEnabled !== false) {
                strokesArr.push({
                  enabled: true, size: { units: 'Pixels', value: s1W + s2W }, position: 'outside', blendMode: 'normal', opacity: 1, overprint: false,
                  fillType: 'gradient', type: 'linear', angle: ztToPsAngle(fx.stroke2GradAngle ?? 90), scale: 1, align: true,
                  gradient: makePsdGrad(fx.stroke2GradColor1, fx.stroke2GradColor2, 'ZumiStroke2')
                });
              } else {
                strokesArr.push({
                  enabled: true, size: { units: 'Pixels', value: s1W + s2W }, position: 'outside', blendMode: 'normal', opacity: 1, overprint: false,
                  fillType: 'color', color: hexToRgbObj(fx.stroke2Color || '#b91c1c')
                });
              }
            }
            if (strokesArr.length > 0) effects.stroke = strokesArr;
            if (fx.gradEnabled) {
              effects.gradientOverlay = [{
                enabled: true, blendMode: 'normal', opacity: 1,
                type: fx.gradType === 'radial' ? 'radial' : 'linear',
                angle: ztToPsAngle(fx.gradAngle ?? 90), scale: 1, align: true,
                gradient: makePsdGrad(fx.gradColor1, fx.gradColor2, 'ZumiGrad')
              }];
            }
            if (fx.patternEnabled) {
              const patRef = registerPsdPattern(fx);
              if (patRef) {
                effects.patternOverlay = [{
                  enabled: true,
                  blendMode: blendToPsd[fx.patternBlend] || 'normal',
                  opacity: clamp((Number(fx.patternOpacity) || 65) / 100, 0.05, 1),
                  linked: true,
                  scale: clamp(Math.round((Number(fx.patternScale) || 100) * patRef.baseScale), 1, 1000),
                  phase: { x: Math.round(Number(fx.patternOffsetX) || 0), y: Math.round(Number(fx.patternOffsetY) || 0) },
                  pattern: { id: patRef.id, name: patRef.name }
                }];
              }
            }
            if (fx.shadowEnabled) {
              effects.dropShadow = [{
                enabled: true, blendMode: 'multiply', color: hexToRgbObj(fx.shadowColor), opacity: clamp((fx.shadowOpacity ?? 75) / 100, 0, 1),
                angle: Math.round(Math.atan2(-(fx.shadowY || 0), -(fx.shadowX || 0)) * 180 / Math.PI),
                distance: { units: 'Pixels', value: Math.round(Math.hypot(fx.shadowX || 0, fx.shadowY || 0)) },
                size: { units: 'Pixels', value: fx.shadowBlur || 8 }
              }];
            }
            if (fx.glowEnabled) {
              effects.outerGlow = { enabled: true, blendMode: 'screen', color: hexToRgbObj(fx.glowColor), opacity: 0.85, size: { units: 'Pixels', value: fx.glowBlur || 14 } };
            }
            if (Object.keys(effects).length > 0) psdLayer.effects = effects;
          }
          children.push(psdLayer);
        }
        const psdDoc = { width: state.imgWidth, height: state.imgHeight, canvas: compositeCanvas, children };
        if (psdPatterns.length > 0) psdDoc.patterns = psdPatterns;
        const buffer = window.agPsd.writePsd(psdDoc);
        return { buffer, layerCount: children.length };
      }

      async function exportPsd(customStem = '') {
        if (!state.bgCanvas) { showToast('Carga una imagen primero.', 'warn'); return; }
        try {
          const { buffer, layerCount } = buildPsdBufferForCurrentPage();
          const defaultStem = sanitizeExportStem((state.imageName || 'pagina').replace(/\.[^.]+$/, ''), 'pagina');
          const stem = sanitizeExportStem(customStem, defaultStem);
          const outName = `${stem}.psd`;
          const dl = await downloadBlob(new Blob([buffer], { type: 'application/octet-stream' }), outName);
          if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
            showToast(`${outName} exportado con ${layerCount} capas editables.`, 'success');
          }
        } catch (err) { showToast('Error al generar .PSD: ' + (err.message || err), 'error'); }
      }

      // ============================================================
      // OPTION 1: OFFLINE PURE-JS PKZIP BUILDER & BATCH CHAPTER EXPORT
      // ============================================================
      const ZIP_CRC32_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
          let c = i;
          for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
          table[i] = c >>> 0;
        }
        return table;
      })();

      function crc32Bytes(u8) {
        let crc = 0xffffffff;
        for (let i = 0; i < u8.length; i++) crc = ZIP_CRC32_TABLE[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
        return (crc ^ 0xffffffff) >>> 0;
      }

      function buildZipBlob(entries) {
        const enc = new TextEncoder();
        const now = new Date();
        const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
        const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
        const usedPaths = new Set();
        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const entry of entries) {
          let rawPath = String(entry.name || 'archivo.bin').replace(/^\/+/, '').replace(/\\/g, '/');
          if (usedPaths.has(rawPath.toLowerCase())) {
            const dot = rawPath.lastIndexOf('.');
            const base = dot > 0 ? rawPath.slice(0, dot) : rawPath;
            const ext = dot > 0 ? rawPath.slice(dot) : '';
            let n = 2;
            while (usedPaths.has(`${base}_${n}${ext}`.toLowerCase())) n++;
            rawPath = `${base}_${n}${ext}`;
          }
          usedPaths.add(rawPath.toLowerCase());

          const nameBytes = enc.encode(rawPath);
          const dataBytes = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
          const crc = crc32Bytes(dataBytes);
          const size = dataBytes.length;

          const lh = new ArrayBuffer(30 + nameBytes.length);
          const lv = new DataView(lh);
          lv.setUint32(0, 0x04034b50, true);
          lv.setUint16(4, 20, true);
          lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
          lv.setUint16(8, 0, true);      // STORE (fast & ideal for JPG/WebP/PSD)
          lv.setUint16(10, dosTime, true);
          lv.setUint16(12, dosDate, true);
          lv.setUint32(14, crc, true);
          lv.setUint32(18, size, true);
          lv.setUint32(22, size, true);
          lv.setUint16(26, nameBytes.length, true);
          lv.setUint16(28, 0, true);
          new Uint8Array(lh, 30).set(nameBytes);

          const ch = new ArrayBuffer(46 + nameBytes.length);
          const cv = new DataView(ch);
          cv.setUint32(0, 0x02014b50, true);
          cv.setUint16(4, 20, true);
          cv.setUint16(6, 20, true);
          cv.setUint16(8, 0x0800, true);
          cv.setUint16(10, 0, true);
          cv.setUint16(12, dosTime, true);
          cv.setUint16(14, dosDate, true);
          cv.setUint32(16, crc, true);
          cv.setUint32(20, size, true);
          cv.setUint32(24, size, true);
          cv.setUint16(28, nameBytes.length, true);
          cv.setUint16(30, 0, true);
          cv.setUint16(32, 0, true);
          cv.setUint16(34, 0, true);
          cv.setUint16(36, 0, true);
          cv.setUint32(38, 0, true);
          cv.setUint32(42, offset, true);
          new Uint8Array(ch, 46).set(nameBytes);

          localParts.push(new Uint8Array(lh), dataBytes);
          centralParts.push(new Uint8Array(ch));
          offset += 30 + nameBytes.length + size;
        }

        const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
        const eocd = new ArrayBuffer(22);
        const ev = new DataView(eocd);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, offset, true);
        ev.setUint16(20, 0, true);

        return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
      }

      async function withPageContext(pageIndex, asyncFn) {
        saveActivePageState();
        const prev = {
          activePageIndex: state.activePageIndex,
          imageName: state.imageName,
          imgWidth: state.imgWidth,
          imgHeight: state.imgHeight,
          bgCanvas: state.bgCanvas,
          bgImageData: state.bgImageData,
          rawCanvas: state.rawCanvas,
          layers: state.layers
        };
        const pg = state.pages[pageIndex];
        if (!pg) throw new Error('Página inválida');
        try {
          state.activePageIndex = pageIndex;
          state.imageName = pg.name;
          state.imgWidth = pg.imgWidth;
          state.imgHeight = pg.imgHeight;
          state.bgCanvas = pg.bgCanvas;
          state.bgImageData = pg.bgImageData;
          state.rawCanvas = pg.rawCanvas || null;
          state.layers = pg.layers || [];
          return await asyncFn(pg);
        } finally {
          state.activePageIndex = prev.activePageIndex;
          state.imageName = prev.imageName;
          state.imgWidth = prev.imgWidth;
          state.imgHeight = prev.imgHeight;
          state.bgCanvas = prev.bgCanvas;
          state.bgImageData = prev.bgImageData;
          state.rawCanvas = prev.rawCanvas;
          state.layers = prev.layers;
        }
      }

      function syncExportModalUI() {
        const isBatch = state.exportScope === 'batch';
        const batchMode = $('selBatchContent').value;
        const pageCount = state.pages.length;
        if ($('optExportFormatPsd')) $('optExportFormatPsd').hidden = isBatch;
        if (isBatch && $('selExportFormat').value === 'application/x-photoshop') {
          $('selExportFormat').value = 'image/jpeg';
        }
        const fmt = $('selExportFormat').value;
        const isSinglePsd = !isBatch && fmt === 'application/x-photoshop';
        $('btnExportScopeSingle').classList.toggle('active', !isBatch);
        $('btnExportScopeBatch').classList.toggle('active', isBatch);
        $('lblBatchPageCount').textContent = `${pageCount} pág${pageCount === 1 ? '' : 's'}`;
        if ($('singleExportNameWrap')) $('singleExportNameWrap').hidden = isBatch;
        if ($('lblSingleExportExt')) {
          $('lblSingleExportExt').textContent = fmt === 'image/webp' ? '.webp' : fmt === 'image/png' ? '.png' : fmt === 'application/x-photoshop' ? '.psd' : '.jpg';
        }
        $('batchExportSection').hidden = !isBatch;
        $('lossyOptionsWrap').hidden = (isBatch && batchMode === 'psd');
        if ($('exportResizeFieldWrap')) $('exportResizeFieldWrap').hidden = isSinglePsd;
        if ($('lossyQualityControlsWrap')) $('lossyQualityControlsWrap').hidden = isSinglePsd;
        $('exportStatCard').hidden = isBatch || isSinglePsd;
        $('lblExportPrimaryBtn').textContent = isBatch
          ? `Exportar capítulo (${pageCount} págs .ZIP)`
          : (isSinglePsd ? 'Descargar .PSD' : 'Descargar imagen');
      }

      function openExportModal(scope = 'single', batchContent = 'images', singleFormat = null) {
        if (!state.pages.length) { showToast('Carga al menos una imagen para exportar.', 'warn'); return; }
        state.exportScope = scope === 'batch' ? 'batch' : 'single';
        if (batchContent) $('selBatchContent').value = batchContent;
        if (singleFormat) $('selExportFormat').value = singleFormat;
        else if (state.exportScope === 'single' && $('selExportFormat').value === 'application/x-photoshop') {
          $('selExportFormat').value = 'image/jpeg';
        }
        $('rngExportQuality').value = state.jpgQuality;
        if ($('inpSingleExportName')) {
          $('inpSingleExportName').value = sanitizeExportStem((state.imageName || 'pagina').replace(/\.[^.]+$/, ''), 'pagina');
        }
        const defaultChap = (state.chapterName || state.imageName.replace(/\.[^.]+$/, '') || 'capitulo')
          .replace(/[^a-zA-Z0-9_\-áéíóúÁÉÍÓÚñÑ ]+/g, '_')
          .trim()
          .replace(/\s+/g, '_') || 'capitulo';
        if (!$('inpBatchChapterName').value.trim() || state.chapterName) {
          $('inpBatchChapterName').value = defaultChap;
        }
        $('batchExportProgressWrap').hidden = true;
        $('batchExportProgressFill').style.width = '0%';
        $('exportModal').classList.add('open');
        syncExportModalUI();
        if (state.exportScope === 'single' && $('selExportFormat').value !== 'application/x-photoshop') {
          refreshExportEstimate();
        }
      }

      async function runBatchChapterZipExport() {
        if (state.batchExportBusy) return;
        if (!state.pages.length) { showToast('No hay páginas abiertas para exportar.', 'warn'); return; }
        const contentMode = $('selBatchContent').value; // 'images' | 'psd' | 'both'
        const needImages = contentMode === 'images' || contentMode === 'both';
        const needPsd = contentMode === 'psd' || contentMode === 'both';
        if (needPsd && (typeof window.agPsd === 'undefined' || !window.agPsd.writePsd)) {
          showToast('ag-psd requiere conexión a internet para exportar .PSD en lote.', 'error');
          return;
        }
        const rawMime = $('selExportFormat').value;
        const mime = rawMime === 'application/x-photoshop' ? 'image/jpeg' : rawMime;
        const maxW = Number($('selExportResize').value) || 0;
        const q = Number($('rngExportQuality').value) || 85;
        const useTarget = $('chkTargetMaxKb').checked;
        const targetKb = Number($('inpTargetMaxKb').value) || 250;
        const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
        const autoWm = $('chkBatchAutoWm').checked;
        const rawZipName = ($('inpBatchChapterName').value || state.chapterName || 'capitulo')
          .trim().replace(/\.zip$/i, '').replace(/[\\/:*?"<>|]+/g, '_') || 'capitulo';

        state.batchExportBusy = true;
        $('btnDownloadOptimized').disabled = true;
        $('batchExportProgressWrap').hidden = false;
        const totalPages = state.pages.length;
        const totalSteps = totalPages * ((needImages ? 1 : 0) + (needPsd ? 1 : 0));
        let doneSteps = 0;
        const entries = [];
        const updateProg = (msg) => {
          const pct = totalSteps > 0 ? Math.min(100, Math.round((doneSteps / totalSteps) * 100)) : 0;
          $('lblBatchExportStatus').textContent = msg;
          $('lblBatchExportPct').textContent = `${pct}%`;
          $('batchExportProgressFill').style.width = `${pct}%`;
        };

        try {
          saveActivePageState();
          for (let pi = 0; pi < totalPages; pi++) {
            const pg = state.pages[pi];
            if (autoWm && !pg.layers.some(isWatermarkLayer)) {
              stampSelectedWatermarksOnPage(pg, { selectLast: false });
            }
            const baseStem = (pg.name || `pagina_${String(pi + 1).padStart(2, '0')}`).replace(/\.[^.]+$/, '');

            if (needImages) {
              updateProg(`Renderizando imagen ${pi + 1}/${totalPages}: ${pg.name}`);
              await new Promise(r => setTimeout(r, 0));
              const res = await withPageContext(pi, async () => {
                for (const l of state.layers) {
                  if (!isWatermarkLayer(l) && (!l.layout || !l.layout.lines)) computeLayerLayout(l, false);
                }
                return encodeWithLossyOptions(mime, q, maxW, useTarget, targetKb);
              });
              if (res && res.blob) {
                const ab = await res.blob.arrayBuffer();
                const prefix = contentMode === 'both' ? 'imagenes/' : '';
                entries.push({ name: `${prefix}${baseStem}.${ext}`, data: new Uint8Array(ab) });
              }
              doneSteps++;
              updateProg(`Imagen ${pi + 1}/${totalPages} lista`);
            }

            if (needPsd) {
              updateProg(`Generando .PSD ${pi + 1}/${totalPages}: ${pg.name}`);
              await new Promise(r => setTimeout(r, 0));
              const psdRes = await withPageContext(pi, async () => buildPsdBufferForCurrentPage());
              if (psdRes && psdRes.buffer) {
                const prefix = contentMode === 'both' ? 'psd/' : '';
                entries.push({ name: `${prefix}${baseStem}.psd`, data: new Uint8Array(psdRes.buffer) });
              }
              doneSteps++;
              updateProg(`.PSD ${pi + 1}/${totalPages} listo`);
            }
          }

          updateProg(`Empaquetando ${entries.length} archivos en .ZIP…`);
          await new Promise(r => setTimeout(r, 0));
          const zipBlob = buildZipBlob(entries);
          $('exportModal').classList.remove('open');
          if (autoWm) { syncAllUI(); render(); scheduleSessionAutoSave(); }
          const dl = await downloadBlob(zipBlob, `${rawZipName}.zip`);
          if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
            showToast(`Capítulo exportado: ${rawZipName}.zip (${entries.length} archivos · ${formatBytes(zipBlob.size)}).`, 'success');
          }
        } catch (err) {
          showToast('Error al exportar capítulo .ZIP: ' + (err.message || err), 'error');
        } finally {
          state.batchExportBusy = false;
          $('btnDownloadOptimized').disabled = false;
          $('batchExportProgressWrap').hidden = true;
        }
      }

      // ============================================================
      // OPTION 2: SESSION AUTO-SAVE & RESUME (IndexedDB 'zumi-typer-session-v1')
      // Completely separate from 'zumi-typer-v1' so saved fonts remain 100% intact.
      // ============================================================
      const SESSION_DB_NAME = 'zumi-typer-session-v1';
      const SESSION_STORE = 'sessions';
      const SESSION_KEY = 'latest';
      let sessionSaveTimer = null;
      let sessionSaveInFlight = false;
      let pendingSavedSession = null;

      function openSessionDB() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error('IndexedDB no disponible'));
          const req = indexedDB.open(SESSION_DB_NAME, 1);
          req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(SESSION_STORE)) {
              req.result.createObjectStore(SESSION_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }

      async function sessionDBOp(mode, key, value) {
        const db = await openSessionDB();
        return new Promise((resolve, reject) => {
          const tx = db.transaction(SESSION_STORE, mode === 'get' ? 'readonly' : 'readwrite');
          const store = tx.objectStore(SESSION_STORE);
          const req = mode === 'get' ? store.get(key) : mode === 'delete' ? store.delete(key) : store.put(value, key);
          req.onsuccess = () => { db.close(); resolve(req.result); };
          req.onerror = () => { db.close(); reject(req.error); };
        });
      }

      function setSessionStatusUI(mode, text) {
        const pill = $('lblSessionStatus');
        const txt = $('lblSessionStatusText');
        if (!pill || !txt) return;
        pill.classList.remove('saved', 'saving', 'error');
        if (mode) pill.classList.add(mode);
        txt.textContent = text;
      }

      function isUntouchedDemoSession() {
        return state.pages.length === 0 && state.scriptLines.length === 0;
      }

      async function ensurePageSavedBlobs(pg) {
        let bgBlob = pg._sourceBgBlob || pg._cachedBgBlob || null;
        if (!bgBlob && pg.bgCanvas) {
          bgBlob = await canvasToBlobAsync(pg.bgCanvas, 'image/webp', 0.96) || await canvasToBlobAsync(pg.bgCanvas, 'image/png', 1);
          pg._cachedBgBlob = bgBlob;
        }
        let rawBlob = pg._sourceRawBlob || pg._cachedRawBlob || null;
        if (!rawBlob && pg.rawCanvas) {
          rawBlob = await canvasToBlobAsync(pg.rawCanvas, 'image/webp', 0.92) || await canvasToBlobAsync(pg.rawCanvas, 'image/png', 1);
          pg._cachedRawBlob = rawBlob;
        }
        return { bgBlob, rawBlob };
      }

      async function saveSessionToIndexedDB({ manual = false } = {}) {
        if (sessionSaveInFlight) return;
        if (state.pages.length === 0) {
          if (manual) showToast('No hay páginas abiertas para guardar en sesión local.', 'warn');
          return;
        }
        if (!manual && isUntouchedDemoSession()) return;
        sessionSaveInFlight = true;
        setSessionStatusUI('saving', 'Guardando…');
        try {
          saveActivePageState();
          const serializedPages = [];
          for (const pg of state.pages) {
            const { bgBlob, rawBlob } = await ensurePageSavedBlobs(pg);
            serializedPages.push({
              id: pg.id,
              name: pg.name,
              imgWidth: pg.imgWidth,
              imgHeight: pg.imgHeight,
              bgBlob,
              rawBlob,
              layers: cloneLayersSnapshotFrom(pg.layers)
            });
          }
          const snapshot = {
            version: 1,
            savedAt: Date.now(),
            chapterName: state.chapterName || '',
            activePageIndex: clamp(state.activePageIndex, 0, Math.max(0, serializedPages.length - 1)),
            activeLineIndex: state.activeLineIndex,
            scriptLines: state.scriptLines,
            ocrPageManualMap: state.ocrPageManualMap || {},
            tolerance: state.tolerance,
            textMode: state.textMode,
            pasteMode: state.pasteMode,
            multiBubbleMode: Boolean(state.multiBubbleMode),
            showOcrBoxes: state.showOcrBoxes,
            showContours: state.showContours,
            showRawOverlay: state.showRawOverlay,
            rawOpacity: state.rawOpacity,
            pages: serializedPages
          };
          await sessionDBOp('put', SESSION_KEY, snapshot);
          const d = new Date(snapshot.savedAt);
          const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          setSessionStatusUI('saved', `Guardado ${hhmm}`);
          if (manual) showToast(`Sesión guardada en este dispositivo (${serializedPages.length} págs).`, 'success');
        } catch (err) {
          setSessionStatusUI('error', 'Sin autoguardado');
          if (manual) showToast('No se pudo guardar la sesión local: ' + (err.message || err), 'error');
        } finally {
          sessionSaveInFlight = false;
        }
      }

      function scheduleSessionAutoSave(delayMs = 1400) {
        if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
        if (isUntouchedDemoSession()) return;
        sessionSaveTimer = setTimeout(() => {
          sessionSaveTimer = null;
          saveSessionToIndexedDB({ manual: false });
        }, delayMs);
      }

      async function clearSavedSession(silent = false) {
        try {
          await sessionDBOp('delete', SESSION_KEY);
          pendingSavedSession = null;
          if ($('sessionResumeBar')) $('sessionResumeBar').hidden = true;
          if ($('btnEmptyRestoreSession')) $('btnEmptyRestoreSession').hidden = true;
          setSessionStatusUI('', 'Local');
          if (!silent) showToast('Sesión guardada eliminada.', 'info');
        } catch (_) {
          if (!silent) showToast('No había sesión guardada o IndexedDB no respondió.', 'warn');
        }
      }

      async function blobToCanvasData(blob, name) {
        const file = blob instanceof File ? blob : new File([blob], name || 'page.png', { type: blob.type || 'image/png' });
        return loadImageFileToCanvas(file);
      }

      async function restoreSavedSession(saved) {
        if (!saved || !Array.isArray(saved.pages) || !saved.pages.length) return;
        try {
          const restoredPages = [];
          for (const sp of saved.pages) {
            if (!sp.bgBlob) continue;
            const loadedBg = await blobToCanvasData(sp.bgBlob, sp.name);
            let rawCanvas = null;
            if (sp.rawBlob) {
              try {
                const loadedRaw = await blobToCanvasData(sp.rawBlob, 'raw_' + sp.name);
                rawCanvas = loadedRaw.canvas;
              } catch (_) {}
            }
            const layers = (sp.layers || []).map(l => ({
              ...l,
              style: cloneStyle(l.style),
              transform: makeDefaultTransform(l.transform || {}),
              ocrBox: l.ocrBox ? { ...l.ocrBox } : null,
              quad: l.quad ? l.quad.map(p => ({ ...p })) : null,
              maskStrokes: cloneMaskStrokes(l.maskStrokes),
              geometry: null, layout: null, renderCache: null
            }));
            restoredPages.push({
              id: sp.id || uid('page'),
              name: sp.name || loadedBg.name,
              imgWidth: loadedBg.width,
              imgHeight: loadedBg.height,
              bgCanvas: loadedBg.canvas,
              bgImageData: loadedBg.canvas.getContext('2d').getImageData(0, 0, loadedBg.width, loadedBg.height),
              rawCanvas,
              _sourceBgBlob: sp.bgBlob,
              _sourceRawBlob: sp.rawBlob || null,
              layers,
              history: [{ label: 'Sesión reanudada', layers: cloneLayersSnapshotFrom(layers), selectedLayerId: null }],
              historyIndex: 0
            });
          }
          if (!restoredPages.length) {
            showToast('La sesión guardada no contenía páginas válidas.', 'warn');
            return;
          }
          state.pages = restoredPages;
          state.chapterName = saved.chapterName || '';
          state.scriptLines = Array.isArray(saved.scriptLines) ? saved.scriptLines : [];
          state.ocrPageManualMap = (saved.ocrPageManualMap && typeof saved.ocrPageManualMap === 'object') ? { ...saved.ocrPageManualMap } : {};
          state.activeLineIndex = clamp(saved.activeLineIndex || 0, 0, Math.max(0, state.scriptLines.length - 1));
          if (typeof saved.tolerance === 'number') state.tolerance = saved.tolerance;
          if (saved.textMode) state.textMode = saved.textMode;
          if (typeof saved.pasteMode === 'boolean') state.pasteMode = saved.pasteMode;
          if (typeof saved.multiBubbleMode === 'boolean') state.multiBubbleMode = saved.multiBubbleMode;
          if (typeof saved.showOcrBoxes === 'boolean') state.showOcrBoxes = saved.showOcrBoxes;
          if (typeof saved.showContours === 'boolean') state.showContours = saved.showContours;
          if (typeof saved.showRawOverlay === 'boolean') state.showRawOverlay = saved.showRawOverlay;
          if (typeof saved.rawOpacity === 'number') state.rawOpacity = saved.rawOpacity;

          // Compute text layouts on every restored page cleanly
          for (let i = 0; i < state.pages.length; i++) {
            await withPageContext(i, async () => {
              for (const l of state.layers) {
                if (!isWatermarkLayer(l)) computeLayerLayout(l, false);
              }
            });
          }

          state.activePageIndex = -1;
          switchToPage(clamp(saved.activePageIndex || 0, 0, state.pages.length - 1));
          if ($('sessionResumeBar')) $('sessionResumeBar').hidden = true;
          if ($('btnEmptyRestoreSession')) $('btnEmptyRestoreSession').hidden = true;
          pendingSavedSession = null;
          const d = new Date(saved.savedAt || Date.now());
          setSessionStatusUI('saved', `Reanudado ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
          showToast(`Sesión reanudada (${restoredPages.length} págs · ${state.scriptLines.filter(l => l.type === 'line').length} líneas).`, 'success');
        } catch (err) {
          showToast('Error al reanudar sesión: ' + (err.message || err), 'error');
        }
      }

      async function refreshSavedSessionIndicators(showTopBar = true) {
        try {
          const saved = await sessionDBOp('get', SESSION_KEY);
          if (!saved || !Array.isArray(saved.pages) || !saved.pages.length) {
            pendingSavedSession = null;
            if ($('sessionResumeBar')) $('sessionResumeBar').hidden = true;
            if ($('btnEmptyRestoreSession')) $('btnEmptyRestoreSession').hidden = true;
            return null;
          }
          pendingSavedSession = saved;
          const pageCount = saved.pages.length;
          const layerCount = saved.pages.reduce((acc, p) => acc + (p.layers?.length || 0), 0);
          const label = saved.chapterName || saved.pages[0]?.name || 'Capítulo';
          const when = saved.savedAt ? new Date(saved.savedAt).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          const metaText = `${label} · ${pageCount} pág${pageCount === 1 ? '' : 's'} · ${layerCount} capa${layerCount === 1 ? '' : 's'}${when ? ' · ' + when : ''}`;
          if ($('lblSessionResumeMeta')) $('lblSessionResumeMeta').textContent = metaText;
          if ($('lblEmptyRestoreSession')) {
            $('lblEmptyRestoreSession').textContent = `Recuperar sesión anterior (${pageCount} pág${pageCount === 1 ? '' : 's'}${when ? ' · ' + when : ''})`;
          }
          if ($('btnEmptyRestoreSession')) $('btnEmptyRestoreSession').hidden = false;
          if (showTopBar && state.pages.length === 0 && $('sessionResumeBar')) {
            $('sessionResumeBar').hidden = false;
          }
          if (window.lucide) window.lucide.createIcons();
          return saved;
        } catch (_) {
          return null;
        }
      }

      async function restoreLatestSavedSessionManually() {
        try {
          const saved = pendingSavedSession || await sessionDBOp('get', SESSION_KEY);
          if (!saved || !Array.isArray(saved.pages) || !saved.pages.length) {
            showToast('No hay ninguna sesión anterior guardada localmente.', 'warn');
            return;
          }
          await restoreSavedSession(saved);
        } catch (err) {
          showToast('No se pudo leer la sesión local: ' + (err.message || err), 'error');
        }
      }

      async function checkSavedSessionOnStartup() {
        await refreshSavedSessionIndicators(true);
      }

      function openSaveProjectModal() {
        saveActivePageState();
        const pagesCount = Math.max(1, state.pages.length);
        const totalLayers = state.pages.length
          ? state.pages.reduce((acc, pg) => acc + (pg.layers ? pg.layers.length : 0), 0)
          : state.layers.length;
        const defaultName = sanitizeExportStem(
          (state.chapterName || state.imageName || 'proyecto').replace(/\.zumi\.json$/i, '').replace(/\.[^.]+$/, ''),
          'proyecto'
        );
        if ($('saveProjectSummary')) {
          $('saveProjectSummary').textContent = `Se guardarán ${pagesCount} página${pagesCount === 1 ? '' : 's'}, ${totalLayers} capa${totalLayers === 1 ? '' : 's'}, tu guion y tus estilos.`;
        }
        const inp = $('inpProjectFileName');
        if (inp) {
          inp.value = defaultName;
          $('saveProjectModal').classList.add('open');
          setTimeout(() => { inp.focus(); inp.select(); }, 30);
        }
      }

      function closeSaveProjectModal() {
        if ($('saveProjectModal')) $('saveProjectModal').classList.remove('open');
      }

      async function executeSaveProjectJson(customName = '') {
        saveActivePageState();
        const cleaned = sanitizeExportStem(
          String(customName || '').trim().replace(/\.zumi\.json$/i, '').replace(/\.json$/i, ''),
          sanitizeExportStem((state.chapterName || state.imageName || 'proyecto').replace(/\.[^.]+$/, ''), 'proyecto')
        );
        state.chapterName = cleaned;
        const pagesSnap = state.pages.map(pg => ({
          id: pg.id,
          name: pg.name,
          layers: cloneLayersSnapshotFrom(pg.layers)
        }));
        const project = {
          app: 'ZumiTyper', version: 4,
          chapterName: cleaned,
          imageName: state.imageName,
          activePageIndex: state.activePageIndex,
          tolerance: state.tolerance,
          wmLibrary: {
            banners: state.wmLibrary.banners.map(({ imgEl, ...r }) => r),
            logos: state.wmLibrary.logos.map(({ imgEl, ...r }) => r),
            activeBannerId: state.wmLibrary.activeBannerId,
            activeLogoId: state.wmLibrary.activeLogoId,
            bannerSide: state.wmLibrary.bannerSide,
            autoStampOnOcr: state.wmLibrary.autoStampOnOcr
          },
          scriptLines: state.scriptLines, styleFolders: state.styleFolders, styles: state.styles,
          layers: cloneLayersSnapshot(),
          pages: pagesSnap
        };
        closeSaveProjectModal();
        const dl = await downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `${cleaned}.zumi.json`);
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Proyecto «${cleaned}.zumi.json» guardado (${Math.max(1, pagesSnap.length)} pág${pagesSnap.length === 1 ? '' : 's'}).`, 'success');
        }
      }

      function saveProjectJson() {
        openSaveProjectModal();
      }

      function isMobileOrTabletDevice() {
        const ua = navigator.userAgent || '';
        return /Android|iPhone|iPad|iPod|Mobile|Tablet|WebView|wv\)/i.test(ua)
          || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      }

      function guessMimeFromFilename(filename, fallback = 'application/octet-stream') {
        const low = String(filename || '').toLowerCase();
        if (low.endsWith('.jpg') || low.endsWith('.jpeg')) return 'image/jpeg';
        if (low.endsWith('.webp')) return 'image/webp';
        if (low.endsWith('.png')) return 'image/png';
        if (low.endsWith('.zip')) return 'application/zip';
        if (low.endsWith('.json')) return 'application/json';
        return fallback;
      }

      function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo'));
          reader.readAsDataURL(blob);
        });
      }

      function triggerAnchorDownload(blob, filename, preferDataUrl = false) {
        const runWithBlobUrl = () => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.rel = 'noopener';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
        };
        if (preferDataUrl && blob.size <= 15 * 1024 * 1024) {
          blobToDataUrl(blob).then((dataUrl) => {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = filename;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => a.remove(), 5000);
          }).catch(runWithBlobUrl);
          return;
        }
        runWithBlobUrl();
      }

      let activeMobileDl = null;
      function closeMobileDownloadModal() {
        if ($('mobileDownloadModal')) $('mobileDownloadModal').classList.remove('open');
        activeMobileDl = null;
      }

      async function openMobileDownloadModal(blob, filename) {
        activeMobileDl = { blob, filename };
        const inp = $('inpMobileDlFilename');
        const lblSize = $('lblMobileDlSize');
        const prevWrap = $('mobileDlPreviewWrap');
        const prevImg = $('imgMobileDlPreview');
        const btnShare = $('btnMobileDlShare');
        if (inp) inp.value = filename;
        if (lblSize) lblSize.textContent = `(${formatBytes(blob.size)})`;

        const mime = blob.type || guessMimeFromFilename(filename);
        const isImg = mime.startsWith('image/');
        if (prevWrap && prevImg) {
          if (isImg && blob.size <= 20 * 1024 * 1024) {
            try {
              prevImg.src = await blobToDataUrl(blob);
              prevWrap.hidden = false;
            } catch (_) { prevWrap.hidden = true; }
          } else {
            prevWrap.hidden = true;
            prevImg.removeAttribute('src');
          }
        }
        if (btnShare) {
          let canShareFiles = false;
          try {
            if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
              const probe = new File([blob], filename, { type: mime });
              canShareFiles = navigator.canShare({ files: [probe] });
            }
          } catch (_) { canShareFiles = false; }
          btnShare.hidden = !canShareFiles;
        }
        if ($('mobileDownloadModal')) $('mobileDownloadModal').classList.add('open');
      }

      async function downloadBlob(blob, filename) {
        const safeName = String(filename || 'archivo').replace(/[\\/:*?"<>|]+/g, '_');
        const mime = blob.type || guessMimeFromFilename(safeName);

        // 1. Optional native host bridge (Zumi OCR Tauri Android / Desktop if host handles 'zumi-typer-download')
        if (isMobileOrTabletDevice() && typeof window.__zumiHostDownload === 'function') {
          try {
            const hostOk = await window.__zumiHostDownload(blob, safeName, mime);
            if (hostOk) return { status: 'host_saved', filename: safeName };
          } catch (_) {}
        }

        // 2. Desktop (PC): instant direct download with safe 60s blob lifetime
        if (!isMobileOrTabletDevice()) {
          triggerAnchorDownload(blob, safeName, false);
          return { status: 'downloaded', filename: safeName };
        }

        // 3. Mobile / Tablet: try native OS Share/Save sheet first (works in Android Chrome, Edge, iOS Safari, modern WebViews)
        try {
          if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
            const fileObj = new File([blob], safeName, { type: mime });
            if (navigator.canShare({ files: [fileObj] })) {
              await navigator.share({ files: [fileObj], title: safeName });
              return { status: 'shared', filename: safeName };
            }
          }
        } catch (err) {
          if (err && err.name === 'AbortError') {
            return { status: 'cancelled', filename: safeName };
          }
          // Gesture expired (e.g., slow batch ZIP) or WebView blocked share -> fall through to modal
        }

        // 4. Mobile / Tablet fallback modal (fresh-gesture Share + data: URL download + long-press preview)
        await openMobileDownloadModal(blob, safeName);
        return { status: 'modal', filename: safeName };
      }

