'use strict';
      // ============================================================
      // FLOATING, COLLAPSIBLE & RESIZABLE PANEL SYSTEM
      // ============================================================
      function setupDockablePanel(panelId, headerId, floatBtnId, resizerId, side) {
        const panel = $(panelId);
        const header = $(headerId);
        const btnFloat = $(floatBtnId);
        const resizer = $(resizerId);

        // Float / Dock toggle
        btnFloat.addEventListener('click', (e) => {
          e.stopPropagation();
          panel.classList.remove('collapsed');
          const isFloating = panel.classList.toggle('floating');
          btnFloat.classList.toggle('active', isFloating);
          resizer.classList.toggle('hidden', isFloating);
          if (isFloating) {
            state.topFloatingZ++;
            panel.style.zIndex = state.topFloatingZ;
            panel.style.top = '68px';
            panel.style.left = side === 'left' ? '48px' : `${Math.max(48, window.innerWidth - 320)}px`;
            panel.style.height = `${Math.min(560, window.innerHeight - 135)}px`;
            showToast(`Panel ${side === 'left' ? 'Typer' : 'Inspector'} flotante: arrástralo desde su título o redimensiónalo en la esquina.`, 'info');
          } else {
            panel.style.left = ''; panel.style.top = ''; panel.style.height = '';
          }
          setTimeout(resizeCanvas, 30);
        });

        // Raise z-index on focus
        panel.addEventListener('mousedown', () => {
          if (panel.classList.contains('floating')) {
            state.topFloatingZ++;
            panel.style.zIndex = state.topFloatingZ;
          }
        });

        // Drag floating window by header
        let dragWin = null;
        header.addEventListener('mousedown', (e) => {
          if (!panel.classList.contains('floating') || e.target.closest('button')) return;
          const r = panel.getBoundingClientRect();
          dragWin = { offX: e.clientX - r.left, offY: e.clientY - r.top };
          e.preventDefault();
        });
        window.addEventListener('mousemove', (e) => {
          if (!dragWin) return;
          panel.style.left = clamp(e.clientX - dragWin.offX, 4, window.innerWidth - 100) + 'px';
          panel.style.top = clamp(e.clientY - dragWin.offY, 44, window.innerHeight - 80) + 'px';
        });
        window.addEventListener('mouseup', () => { dragWin = null; });

        // Docked horizontal resizer splitter
        let resizing = false;
        resizer.addEventListener('mousedown', (e) => {
          if (panel.classList.contains('collapsed') || panel.classList.contains('floating')) return;
          resizing = true; resizer.classList.add('dragging'); e.preventDefault();
        });
        window.addEventListener('mousemove', (e) => {
          if (!resizing) return;
          const w = side === 'left' ? clamp(e.clientX - 40, 210, 390) : clamp(window.innerWidth - e.clientX - 34, 225, 400);
          panel.style.width = w + 'px';
          resizeCanvas();
        });
        window.addEventListener('mouseup', () => {
          if (resizing) { resizing = false; resizer.classList.remove('dragging'); }
        });
      }

      // ============================================================
      // UI SYNCHRONIZATION
      // ============================================================
      function getSelectedLayer() { return state.layers.find(l => l.id === state.selectedLayerId) || null; }
      function getSelectedLayers() {
        const idSet = new Set(Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : []);
        if (state.selectedLayerId) idSet.add(state.selectedLayerId);
        const list = state.layers.filter(l => idSet.has(l.id));
        return list;
      }
      function isLayerSelected(id) {
        if (!id) return false;
        if (id === state.selectedLayerId) return true;
        return Array.isArray(state.selectedLayerIds) && state.selectedLayerIds.includes(id);
      }
      function setSingleSelectedLayer(id) {
        state.selectedLayerId = id || null;
        state.selectedLayerIds = id ? [id] : [];
      }
      function getSelectedTextLayer() { const sel = getSelectedLayer(); return (sel && !isWatermarkLayer(sel)) ? sel : null; }
      function getEditableStyleTarget() { const sel = getSelectedTextLayer(); return sel ? sel.style : state.toolStyle; }

      function syncToolbarUI() {
        const s = getEditableStyleTarget(), fx = s.fx || makeDefaultFx(), warp = s.warp || makeDefaultWarp();
        const sel = getSelectedLayer(), tr = (sel && sel.transform) ? sel.transform : makeDefaultTransform();

        const selEl = $('selFontFamily');
        if (![...selEl.options].some(o => o.value === s.fontFamily)) {
          const opt = document.createElement('option'); opt.value = s.fontFamily; opt.textContent = s.fontFamily; selEl.appendChild(opt);
        }
        selEl.value = s.fontFamily;
        if ($('lblTopFontName')) {
          $('lblTopFontName').textContent = s.fontFamily;
          $('lblTopFontName').style.fontFamily = `"${String(s.fontFamily || 'Comic Neue').replace(/"/g, '')}", sans-serif`;
        }
        const isPartial = sel && hasActivePartialTextSelection(sel);
        const partialStyle = isPartial ? getRichStyleAtChar(sel, state.textSelection.start, (sel.layout ? sel.layout.fontSize : s.fontSize)) : null;
        $('btnBold').classList.toggle('active', partialStyle ? !!partialStyle.bold : !!s.bold);
        $('btnItalic').classList.toggle('active', partialStyle ? !!partialStyle.italic : !!s.italic);
        $('btnUpper').classList.toggle('active', !!s.uppercase);
        $('inpFontSize').value = Math.round(partialStyle ? partialStyle.fontSize : s.fontSize);
        $('inpFontSize').classList.toggle('opt-partial-active', !!isPartial);
        $('inpFontSize').setAttribute('data-tip', isPartial ? 'Tamaño de la selección (px)' : 'Tamaño (px)');
        $('btnAutoFit').classList.toggle('active', !!s.autoFit);
        const curAlign = normalizeAlign(s.align); ['left', 'center', 'right'].forEach(al => $(al === 'left' ? 'btnAlignLeft' : al === 'center' ? 'btnAlignCenter' : 'btnAlignRight').classList.toggle('active', curAlign === al));
        $('inpLineHeight').value = Number(s.lineHeight).toFixed(2);
        if ($('inpLetterSpacing')) {
          const dispTrack = partialStyle ? partialStyle.letterSpacing : (Number(s.letterSpacing) || 0);
          if (document.activeElement !== $('inpLetterSpacing')) $('inpLetterSpacing').value = Number(dispTrack.toFixed(1));
          $('inpLetterSpacing').classList.toggle('opt-partial-active', !!isPartial);
          $('inpLetterSpacing').setAttribute('data-tip', isPartial ? 'Separación de letras de la selección (px)' : 'Separación de letras / Tracking (px)');
        }
        if ($('inpBaselineShift')) {
          const dispShift = partialStyle ? partialStyle.baselineShift : (Number(s.baselineShift) || 0);
          if (document.activeElement !== $('inpBaselineShift')) $('inpBaselineShift').value = Math.round(dispShift);
          $('inpBaselineShift').classList.toggle('opt-partial-active', !!isPartial);
          $('inpBaselineShift').setAttribute('data-tip', isPartial ? 'Desplazamiento vertical de la selección (px)' : 'Desplazamiento vertical / Baseline (px)');
        }
        $('inpTextColor').value = s.color;
        $('btnStrokeToggle').classList.toggle('active', !!s.strokeEnabled);
        $('inpStrokeColor').value = s.strokeColor;
        $('inpStrokeWidth').value = s.strokeWidth;
        $('rngMargin').value = s.margin; $('lblMarginVal').textContent = `${s.margin}px`;

        const hasFx = fx.gradEnabled || fx.strokeGradEnabled || fx.stroke2Enabled || fx.patternEnabled || fx.shadowEnabled || fx.glowEnabled || fx.motionEnabled;
        $('btnFxPopover').classList.toggle('active', hasFx || $('fxPopover').classList.contains('open'));
        if ($('btnFxPatternToggle')) {
          $('btnFxPatternToggle').textContent = fx.patternEnabled ? 'Activado' : 'Desactivado';
          $('btnFxPatternToggle').classList.toggle('active', !!fx.patternEnabled);
          $('inpPatternColor').value = fx.patternColor || '#14141d';
          if ($('selPatternBlend')) $('selPatternBlend').value = fx.patternBlend || 'source-over';
          const pSc = Math.round(fx.patternScale || 100);
          $('rngPatternScale').value = pSc;
          if (document.activeElement !== $('inpPatternScale')) $('inpPatternScale').value = pSc;
          $('rngPatternOpacity').value = fx.patternOpacity || 65;
          $('lblPatternOpacity').textContent = `${fx.patternOpacity || 65}%`;
          const pOx = Math.round(fx.patternOffsetX || 0);
          const pOy = Math.round(fx.patternOffsetY || 0);
          const pAng = Math.round(fx.patternAngle || 0);
          $('rngPatternOffX').value = clamp(pOx, -400, 400);
          $('rngPatternOffY').value = clamp(pOy, -400, 400);
          if (document.activeElement !== $('inpPatternOffX')) $('inpPatternOffX').value = pOx;
          if (document.activeElement !== $('inpPatternOffY')) $('inpPatternOffY').value = pOy;
          $('rngPatternAngle').value = pAng;
          if (document.activeElement !== $('inpPatternAngle')) $('inpPatternAngle').value = pAng;
          if ($('lblPatternPosCoords')) $('lblPatternPosCoords').textContent = `${pOx}, ${pOy}`;
          if (typeof updatePatternPosPadPreview === 'function') updatePatternPosPadPreview();
          document.querySelectorAll('#fxPatternGrid .pattern-card').forEach(el => el.classList.toggle('active', el.dataset.pid === (fx.patternId || 'halftone_dots')));
        }

        $('btnFxGradToggle').textContent = fx.gradEnabled ? 'Activado' : 'Desactivado';
        $('btnFxGradToggle').classList.toggle('active', !!fx.gradEnabled);
        $('inpGradC1').value = fx.gradColor1; $('inpGradC2').value = fx.gradColor2;
        $('btnGradLinear').classList.toggle('active', fx.gradType !== 'radial');
        $('btnGradRadial').classList.toggle('active', fx.gradType === 'radial');
        $('rngGradAngle').value = fx.gradAngle; $('lblGradAngle').textContent = `${fx.gradAngle}°`;

        $('btnFxShadowToggle').textContent = fx.shadowEnabled ? 'Activado' : 'Desactivado';
        $('btnFxShadowToggle').classList.toggle('active', !!fx.shadowEnabled);
        $('inpShadowColor').value = fx.shadowColor; $('inpShadowOpacity').value = fx.shadowOpacity;
        $('inpShadowX').value = fx.shadowX; $('lblShadowX').textContent = `${fx.shadowX}px`;
        $('inpShadowY').value = fx.shadowY; $('lblShadowY').textContent = `${fx.shadowY}px`;
        $('inpShadowBlur').value = fx.shadowBlur; $('lblShadowBlur').textContent = `${fx.shadowBlur}px`;

        $('btnFxGlowToggle').textContent = fx.glowEnabled ? 'Activado' : 'Desactivado';
        $('btnFxGlowToggle').classList.toggle('active', !!fx.glowEnabled);
        $('inpGlowColor').value = fx.glowColor;
        $('inpGlowBlur').value = fx.glowBlur; $('lblGlowBlur').textContent = `${fx.glowBlur}px`;
        $('inpGlowStrength').value = fx.glowStrength; $('lblGlowStrength').textContent = `${fx.glowStrength}×`;

        if ($('btnFxStroke2Toggle')) {
          const s1On = !!(s.strokeEnabled && Number(s.strokeWidth) > 0);
          const s2On = !!(fx.stroke2Enabled && Number(fx.stroke2Width) > 0);
          $('dotStroke1').classList.toggle('on', s1On);
          $('dotStroke2').classList.toggle('on', s2On);
          $('pillOrderS1').classList.toggle('on', s1On);
          $('pillOrderS2').classList.toggle('on', s2On);
          $('pillOrderS1').textContent = s1On ? `1. Interior (${Math.round(s.strokeWidth)}px)` : '1. Interior';
          $('pillOrderS2').textContent = s2On ? `2. Exterior (${Math.round(fx.stroke2Width)}px)` : '2. Exterior';

          // Stroke 1 controls (synced with top toolbar)
          $('btnFxStroke1Toggle').textContent = s.strokeEnabled ? 'Activado' : 'Desactivado';
          $('btnFxStroke1Toggle').classList.toggle('active', !!s.strokeEnabled);
          const s1w = Math.round(s.strokeWidth ?? 4);
          $('rngStroke1Width').value = s1w;
          if (document.activeElement !== $('inpStroke1Width')) $('inpStroke1Width').value = s1w;
          const isS1Grad = !!fx.strokeGradEnabled;
          $('btnStroke1Solid').classList.toggle('active', !isS1Grad);
          $('btnStroke1Grad').classList.toggle('active', isS1Grad);
          $('stroke1SolidRow').style.display = isS1Grad ? 'none' : 'flex';
          $('stroke1GradRow').style.display = isS1Grad ? 'flex' : 'none';
          $('inpStroke1SolidColor').value = s.strokeColor || '#ffffff';
          $('inpStroke1GradC1').value = fx.strokeGradColor1 || '#3b0a0a';
          $('inpStroke1GradC2').value = fx.strokeGradColor2 || '#dc2626';
          const s1a = Math.round(fx.strokeGradAngle ?? 90);
          $('rngStroke1GradAngle').value = s1a;
          if (document.activeElement !== $('inpStroke1GradAngle')) $('inpStroke1GradAngle').value = s1a;

          // Stroke 2 controls
          $('btnFxStroke2Toggle').textContent = fx.stroke2Enabled ? 'Activado' : 'Desactivado';
          $('btnFxStroke2Toggle').classList.toggle('active', !!fx.stroke2Enabled);
          const s2w = Math.round(fx.stroke2Width ?? 5);
          $('rngStroke2Width').value = s2w;
          if (document.activeElement !== $('inpStroke2Width')) $('inpStroke2Width').value = s2w;
          const isS2Grad = fx.stroke2GradEnabled !== false;
          $('btnStroke2Solid').classList.toggle('active', !isS2Grad);
          $('btnStroke2Grad').classList.toggle('active', isS2Grad);
          $('stroke2SolidRow').style.display = isS2Grad ? 'none' : 'flex';
          $('stroke2GradRow').style.display = isS2Grad ? 'flex' : 'none';
          $('inpStroke2Color').value = fx.stroke2Color || '#b91c1c';
          $('inpStroke2GradC1').value = fx.stroke2GradColor1 || '#2a0b0b';
          $('inpStroke2GradC2').value = fx.stroke2GradColor2 || '#dc2626';
          const s2a = Math.round(fx.stroke2GradAngle ?? 90);
          $('rngStroke2GradAngle').value = s2a;
          if (document.activeElement !== $('inpStroke2GradAngle')) $('inpStroke2GradAngle').value = s2a;
        }

        if ($('btnFxMotionToggle')) {
          $('btnFxMotionToggle').textContent = fx.motionEnabled ? 'Activado' : 'Desactivado';
          $('btnFxMotionToggle').classList.toggle('active', !!fx.motionEnabled);
          $('btnMotionClassic').classList.toggle('active', fx.motionStyle !== 'trail');
          $('btnMotionTrail').classList.toggle('active', fx.motionStyle === 'trail');
          const mAng = Math.round(fx.motionAngle || 0);
          const mDist = Math.round(fx.motionDist ?? 12);
          $('rngMotionAngle').value = mAng;
          if (document.activeElement !== $('inpMotionAngle')) $('inpMotionAngle').value = mAng;
          $('rngMotionDist').value = mDist;
          if (document.activeElement !== $('inpMotionDist')) $('inpMotionDist').value = mDist;
        }

        document.querySelectorAll('.shaper-btn').forEach(btn => btn.classList.toggle('active', (s.shapeBias || 'diamond') === btn.dataset.shape));
        $('btnShowOcrBoxes').classList.toggle('active', state.showOcrBoxes);
        $('btnShowContours').classList.toggle('active', state.showContours);
        $('btnPasteMode').classList.toggle('active', state.pasteMode);

        // Sync Capishot foreground/stroke swatch previews in left rail
        if ($('swatchTextFg')) $('swatchTextFg').style.background = s.color;
        if ($('swatchStrokeBg')) $('swatchStrokeBg').style.background = s.strokeColor;

        const currentMode = (sel && !isWatermarkLayer(sel)) ? sel.mode : state.textMode;
        const barMode = state.textMode === 'multibubble' ? 'multibubble' : currentMode;
        $('modeFloating').classList.toggle('active', barMode === 'floating');
        $('modeNarration').classList.toggle('active', barMode === 'narration');
        $('modeBubble').classList.toggle('active', barMode === 'bubble');
        if ($('modeMultiBubble')) $('modeMultiBubble').classList.toggle('active', barMode === 'multibubble');
        if (typeof syncQuickMultiBubblePill === 'function') syncQuickMultiBubblePill();

        // CONTEXTUAL BOTTOM BAR: visible when Text tool (T) is active AND enabled in Ventana menu
        if ($('textToolModeBar')) {
          $('textToolModeBar').classList.toggle('visible', state.activeTool === 'text' && state.showBottomBar !== false);
        }
        if ($('lblBottomBarMenuState')) {
          $('lblBottomBarMenuState').textContent = state.showBottomBar !== false ? '✓' : 'Oculta';
        }
        if ($('lblHyphenationMenuState')) {
          $('lblHyphenationMenuState').textContent = state.autoHyphenate !== false ? '✓' : 'Desactivada';
        }
        renderBottomQuickStylesBar();

        // Sync Left Tool Rail & contextual top options bar (Text vs Mask/Eraser)
        const toolMeta = {
          select: { icon: 'mouse-pointer-2', tip: 'Herramienta Mover / Seleccionar (V)', group: 'optsGroupText' },
          text: { icon: 'message-square-text', tip: 'Herramienta Texto en globo (T)', group: 'optsGroupText' },
          mask: { icon: 'eraser', tip: 'Borrador / Máscara de texto (E · Alt restaura · [ ] tamaño)', group: 'optsGroupMask' },
          hand: { icon: 'hand', tip: 'Herramienta Mano (H)', group: 'optsGroupText' },
          zoom: { icon: 'search', tip: 'Herramienta Lupa / Zoom (Z · Clic acerca, Alt+Clic aleja)', group: 'optsGroupText' }
        };
        document.querySelectorAll('.tool-rail-btn[data-tool]').forEach(b => {
          b.classList.toggle('active', b.dataset.tool === state.activeTool);
        });
        const tm = toolMeta[state.activeTool] || toolMeta.text;
        const isMaskTool = state.activeTool === 'mask';
        if ($('optsGroupText')) $('optsGroupText').classList.toggle('active', !isMaskTool);
        if ($('optsGroupMask')) $('optsGroupMask').classList.toggle('active', isMaskTool);
        if (isMaskTool) {
          if ($('btnMaskModeErase')) $('btnMaskModeErase').classList.toggle('active', state.maskBrushMode !== 'restore');
          if ($('btnMaskModeRestore')) $('btnMaskModeRestore').classList.toggle('active', state.maskBrushMode === 'restore');
          if ($('rngMaskSize')) $('rngMaskSize').value = state.maskBrushSize || 28;
          if ($('lblMaskSize')) $('lblMaskSize').textContent = `${state.maskBrushSize || 28}px`;
          if ($('rngMaskHardness')) $('rngMaskHardness').value = state.maskBrushHardness ?? 85;
          if ($('lblMaskHardness')) $('lblMaskHardness').textContent = `${state.maskBrushHardness ?? 85}%`;
          const maskCount = (sel && Array.isArray(sel.maskStrokes)) ? sel.maskStrokes.length : 0;
          if ($('btnMaskClear')) $('btnMaskClear').disabled = !(sel && maskCount > 0);
          if ($('lblMaskTarget')) {
            if (!sel) {
              $('lblMaskTarget').textContent = 'Haz clic sobre una capa de texto para borrar';
            } else {
              const previewTxt = isWatermarkLayer(sel) ? 'Marca de agua' : (sel.text || 'Texto').replace(/\s+/g, ' ').slice(0, 26);
              $('lblMaskTarget').textContent = `Capa: ${previewTxt}${maskCount ? ` · ${maskCount} trazos` : ''}`;
            }
          }
        }
        if ($('activeToolBadge')) {
          $('activeToolBadge').title = tm.tip;
          $('activeToolBadge').innerHTML = `<i data-lucide="${tm.icon}" width="14" height="14"></i>`;
        }
        if ($('lblShaperActive')) {
          const shNames = { diamond: 'Rombo', narrow: 'Estrecho', balanced: 'Equilibrado', wide: 'Ancho' };
          $('lblShaperActive').textContent = shNames[s.shapeBias || 'diamond'] || 'Rombo';
        }

        $('inpTolerance').value = state.tolerance;
        $('inpOffsetX').value = sel ? Math.round(sel.offsetX || 0) : 0; $('inpOffsetY').value = sel ? Math.round(sel.offsetY || 0) : 0;
        $('inpOffsetX').disabled = !sel; $('inpOffsetY').disabled = !sel;
        const canResizeBox = !!(sel && !isWatermarkLayer(sel) && !sel.perspectiveEnabled);
        if ($('inpLayerBoxW')) {
          $('inpLayerBoxW').disabled = !canResizeBox;
          if (canResizeBox) {
            const vb = getLayerVisualBounds(sel);
            $('inpLayerBoxW').value = Math.round(vb.w || sel.w || 0);
          } else {
            $('inpLayerBoxW').value = '';
          }
        }
        if ($('btnExpandSingleLine')) $('btnExpandSingleLine').disabled = !canResizeBox;
        const modeNames = { bubble: 'Texto globo', multibubble: 'Multiglobo', narration: 'Narración', floating: 'Flotante/SFX', perspective: 'Perspectiva 4pts' };
        $('lblSelectedLayerMode').textContent = sel ? (modeNames[sel.mode] || sel.mode) : 'Herramienta';
        $('btnNarrationBgToggle').textContent = `Fondo caja: ${s.boxBgEnabled ? 'Sí' : 'Off'}`;
        $('btnNarrationBgToggle').classList.toggle('active', !!s.boxBgEnabled);
        $('inpBoxBgColor').value = s.boxBgColor || '#ffffff';

        const sfx = makeDefaultSfx(s.sfx || {});
        document.querySelectorAll('.sfx-preset-btn').forEach(b => b.classList.toggle('active', b.dataset.sfxPreset === (sfx.preset || 'none')));
        if ($('btnSfxFollowCurve')) {
          $('btnSfxFollowCurve').classList.toggle('active', sfx.followCurve !== false);
          $('btnSfxFollowCurve').textContent = `Girar letras: ${sfx.followCurve !== false ? 'Sí' : 'No'}`;
        }
        if ($('btnSeparateSfxLetters')) {
          $('btnSeparateSfxLetters').disabled = !(sel && !isWatermarkLayer(sel) && (sel.text || '').trim().length > 1);
        }
        $('selWarpType').value = warp.type || 'none';
        const setSliderNum = (rngId, inpId, val) => {
          const r = $(rngId), n = $(inpId);
          if (r) r.value = val;
          if (n && document.activeElement !== n) n.value = val;
        };
        setSliderNum('rngSfxIntensity', 'inpSfxIntensity', Math.round(sfx.intensity ?? 10));
        setSliderNum('rngSfxTaper', 'inpSfxTaper', Math.round(sfx.taper ?? 0));
        setSliderNum('rngWarpBend', 'inpWarpBend', Math.round(warp.bend || 0));
        setSliderNum('rngWarpDistH', 'inpWarpDistH', Math.round(warp.distH || 0));
        setSliderNum('rngWarpDistV', 'inpWarpDistV', Math.round(warp.distV || 0));

        setSliderNum('rngRotation', 'inpRotation', Math.round(tr.rotation || 0));
        setSliderNum('rngSkewX', 'inpSkewX', Math.round(tr.skewX || 0));
        setSliderNum('rngSkewY', 'inpSkewY', Math.round(tr.skewY || 0));
        setSliderNum('rngScaleX', 'inpScaleX', Math.round(tr.scaleX || 100));
        setSliderNum('rngScaleY', 'inpScaleY', Math.round(tr.scaleY || 100));

        const isPersp = !!(sel && sel.perspectiveEnabled);
        $('btnTogglePerspQuad').classList.toggle('active', isPersp);
        $('btnTogglePerspQuad').innerHTML = `<i data-lucide="box" width="13" height="13"></i> ${isPersp ? 'Desactivar malla 4 esquinas' : 'Activar malla 4 esquinas'}`;

        // RAW & Watermark UI sync
        $('btnRawQuickToggle').classList.toggle('active', state.showRawOverlay);
        $('btnToggleRawPanel').classList.toggle('active', state.showRawOverlay);
        $('rngRawOpacity').value = state.rawOpacity; $('lblRawOpacity').textContent = `${state.rawOpacity}%`;

        const hasWmOnPage = state.layers.some(l => isWatermarkLayer(l) && l.visible);
        $('selBannerSide').value = state.wmLibrary.bannerSide || 'left';
        $('chkAutoStampWmOnOcr').checked = !!state.wmLibrary.autoStampOnOcr;

        // Selected Watermark Inspector Controls (syncs both Propiedades box & Marcas de agua drawer)
        const selWmBox = $('wmSelectedControls');
        const activeWmForAlign = (sel && isWatermarkLayer(sel)) ? sel : state.layers.find(l => isWatermarkLayer(l) && l.visible);
        if ($('lblStudioWmEdgeBadge')) {
          if (activeWmForAlign) {
            const stE = getWatermarkEdgeState(activeWmForAlign);
            $('lblStudioWmEdgeBadge').textContent = stE.labels.length ? `✓ ${stE.labels.join(' · ')}` : `X:${Math.round(stE.bounds.left)} Y:${Math.round(stE.bounds.top)}`;
            $('lblStudioWmEdgeBadge').style.color = stE.atEdge ? '#6ee7b7' : 'var(--text-muted)';
          } else {
            $('lblStudioWmEdgeBadge').textContent = 'Sin marca';
            $('lblStudioWmEdgeBadge').style.color = 'var(--text-dim)';
          }
        }
        ['btnStudioWmLeft','btnStudioWmCenter','btnStudioWmRight','btnStudioWmTop','btnStudioWmMiddle','btnStudioWmBottom'].forEach(bid => {
          if ($(bid)) $(bid).disabled = !activeWmForAlign;
        });
        if ($('btnCopyWmPosAllPages')) $('btnCopyWmPosAllPages').disabled = !state.layers.some(l => isWatermarkLayer(l));

        if (sel && isWatermarkLayer(sel)) {
          const stE = getWatermarkEdgeState(sel);
          selWmBox.style.display = 'block';
          $('lblSelWmTitle').textContent = sel.text || (sel.wmKind === 'banner' ? 'Banner lateral' : 'Logo / Nombre');
          if ($('lblSelWmEdgeBadge')) {
            $('lblSelWmEdgeBadge').textContent = stE.labels.length ? `✓ ${stE.labels.join(' · ')}` : `X:${Math.round(stE.bounds.left)} Y:${Math.round(stE.bounds.top)}`;
            $('lblSelWmEdgeBadge').style.color = stE.atEdge ? '#6ee7b7' : 'var(--text-muted)';
          }
          $('rngSelWmOpacity').value = Math.round(sel.wmOpacity ?? 88);
          $('lblSelWmOpacity').textContent = `${Math.round(sel.wmOpacity ?? 88)}%`;
          $('rngSelWmScale').value = Math.round(sel.wmScale ?? 45);
          $('lblSelWmScale').textContent = `${Math.round(sel.wmScale ?? 45)}%`;
          $('selSelWmBlend').value = sel.wmBlend || 'source-over';
        } else {
          selWmBox.style.display = 'none';
        }
        if ($('lblStylesDrawerTitle')) {
          $('lblStylesDrawerTitle').textContent = `Estilos (${state.styles.length})`;
        }
        if (window.lucide) window.lucide.createIcons();
      }

      function serializeScriptItemLine(item) {
        if (!item) return '';
        if (item.type === 'page') return (item.rawText || item.text || `Page ${item.pageNumber || 1}`).replace(/\r?\n/g, ' ');
        if (item.type === 'note') return (item.rawText || item.text || '##').replace(/\r?\n/g, ' ');
        const raw = item.rawText !== undefined && item.rawText !== null ? String(item.rawText) : (item.prefix ? `${item.prefix} ${item.text || ''}` : (item.text || ''));
        return raw.replace(/\r?\n/g, ' \\n ');
      }

      function updateActiveScriptHeaderUI() {
        const dialogueLines = state.scriptLines.filter(l => l.type === 'line');
        $('lblLineCount').textContent = `${dialogueLines.length} líneas`;
        const cur = state.scriptLines[state.activeLineIndex];
        if (cur && cur.type === 'line') {
          const dlgPos = dialogueLines.indexOf(cur) + 1;
          $('lblActiveLineIdx').textContent = `Línea ${dlgPos} / ${dialogueLines.length}`;
          $('lblActiveLinePreview').textContent = cur.text || '(vacía)';
          const stObj = resolveStyleForScriptLine(cur) || state.styles.find(x => x.id === (cur.styleId || state.activeStyleId));
          const displayPref = (stObj && (stObj.prefix || (Array.isArray(stObj.prefixes) && stObj.prefixes[0]))) || cur.prefix || '';
          $('lblActiveStyleBadge').textContent = `Estilo: ${stObj ? stObj.name : 'Actual'}${displayPref ? ' (' + displayPref + ')' : ''}`;
          $('lblActiveCoordBadge').textContent = cur.ocrBox ? `OCR: ${cur.ocrBox.x},${cur.ocrBox.y}` : `Pág ${(cur.pageIndex ?? 0) + 1}`;
        } else {
          $('lblActiveLineIdx').textContent = `${dialogueLines.length} líneas`;
          $('lblActiveLinePreview').textContent = cur ? cur.text : 'Escribe, pega tu guion o importa un JSON OCR.';
          $('lblActiveStyleBadge').textContent = 'Estilo: Actual';
          $('lblActiveCoordBadge').textContent = '—';
        }
      }

      function updateScriptHighlightPosition() {
        const ed = $('scriptUnifiedEditor');
        const hi = $('scriptActiveHighlight');
        const gutter = $('scriptLineGutter');
        if (!ed || !hi) return;
        const idx = clamp(state.activeLineIndex, 0, Math.max(0, state.scriptLines.length - 1));
        hi.style.display = state.scriptLines.length ? 'block' : 'none';
        hi.style.top = `${6 + idx * 22 - ed.scrollTop}px`;
        if (gutter) {
          gutter.scrollTop = ed.scrollTop;
          gutter.querySelectorAll('.script-gutter-row').forEach((row, i) => row.classList.toggle('active', i === idx));
        }
      }

      function renderScriptGutterOnly() {
        const gutter = $('scriptLineGutter');
        if (!gutter) return;
        const placedSet = new Set(state.layers.map(l => l.lineIndex).filter(i => i !== null));
        gutter.innerHTML = '';
        let visualNum = 0;
        const totalRows = Math.max(1, state.scriptLines.length);
        for (let idx = 0; idx < totalRows; idx++) {
          const item = state.scriptLines[idx];
          const row = document.createElement('div');
          row.className = 'script-gutter-row' + (idx === state.activeLineIndex ? ' active' : '');
          if (!item) {
            row.textContent = '1';
          } else if (item.type === 'page') {
            row.classList.add('is-page');
            row.title = `Ir a ${item.text}`;
            row.textContent = `P${item.pageNumber || 1}`;
            row.addEventListener('click', () => {
              const pgTarget = Math.max(0, (item.pageNumber || 1) - 1);
              if (pgTarget < state.pages.length) switchToPage(pgTarget);
              else showToast(`Aún no has cargado la página ${item.pageNumber}.`, 'warn');
            });
          } else if (item.type === 'note') {
            row.classList.add('is-note');
            row.title = item.text;
            row.textContent = '##';
          } else {
            visualNum++;
            const hasPlaced = placedSet.has(idx) && (item.pageIndex === undefined || item.pageIndex === state.activePageIndex);
            const dotHtml = hasPlaced
              ? '<span class="script-gutter-dot ok" title="Colocado en página"></span>'
              : (item.ocrBox ? '<span class="script-gutter-dot ocr" title="Tiene coordenadas OCR"></span>' : '');
            row.innerHTML = `${dotHtml}<span>${visualNum}</span>`;
            row.title = hasPlaced ? `Línea ${visualNum} (colocada)` : (item.ocrBox ? `Línea ${visualNum} (OCR listo)` : `Línea ${visualNum}`);
            row.addEventListener('click', () => selectScriptLineByIndex(idx, true));
          }
          gutter.appendChild(row);
        }
        updateScriptHighlightPosition();
      }

      function selectScriptLineByIndex(idx, focusCaret = false) {
        if (idx < 0 || idx >= state.scriptLines.length) return;
        const item = state.scriptLines[idx];
        state.activeLineIndex = idx;
        if (item && item.type === 'line') {
          if (item.pageIndex !== undefined && item.pageIndex !== state.activePageIndex && item.pageIndex >= 0 && item.pageIndex < state.pages.length) {
            switchToPage(item.pageIndex);
            state.activeLineIndex = idx;
          }
          const linked = state.layers.find(l => l.lineIndex === idx);
          if (linked) {
            setSingleSelectedLayer(linked.id);
          } else if (item.styleId) {
            const st = state.styles.find(x => x.id === item.styleId);
            if (st) {
              state.activeStyleId = st.id;
              state.toolStyle = resolveStyleWithTopLocks(st);
              if (state.textMode !== 'multibubble') state.textMode = st.mode || state.textMode;
            }
          }
        }
        updateActiveScriptHeaderUI();
        updateScriptHighlightPosition();
        syncToolbarUI();
        renderLayersUI();
        render();
        if (focusCaret) {
          const ed = $('scriptUnifiedEditor');
          if (ed) {
            const lines = ed.value.split('\n');
            let pos = 0;
            for (let i = 0; i < Math.min(idx, lines.length); i++) pos += lines[i].length + 1;
            ed.focus();
            ed.setSelectionRange(pos, pos);
            const targetTop = Math.max(0, idx * 22 - ed.clientHeight * 0.35);
            if (idx * 22 < ed.scrollTop || (idx + 1) * 22 > ed.scrollTop + ed.clientHeight) ed.scrollTop = targetTop;
            updateScriptHighlightPosition();
          }
        }
      }

      let isSyncingScriptEditor = false;
      function syncScriptLinesFromEditorValue(rawVal) {
        const cleaned = String(rawVal || '').replace(/\r/g, '');
        if (!cleaned.trim()) {
          state.scriptLines = [];
          state.activeLineIndex = 0;
          updateActiveScriptHeaderUI();
          renderScriptGutterOnly();
          render();
          return;
        }
        const prev = state.scriptLines.slice();
        const rawArr = cleaned.split('\n');
        let curPageIdx = Math.max(0, state.activePageIndex);
        const nextLines = rawArr.map((rawLine, idx) => {
          const prevItem = prev[idx];
          const cleanRaw = rawLine.replace(/\s*\\n\s*/g, '\n');
          const p = parseLineWithPrefix(cleanRaw);
          if (p.type === 'page') {
            const matchedIdx = (p.pageFilename && typeof matchLoadedPageIndexForFilename === 'function')
              ? matchLoadedPageIndexForFilename(p.pageFilename, Math.max(0, p.pageNumber - 1))
              : Math.max(0, p.pageNumber - 1);
            curPageIdx = matchedIdx >= 0 ? matchedIdx : Math.max(0, p.pageNumber - 1);
            return {
              id: (prevItem && prevItem.type === 'page') ? prevItem.id : uid('line'),
              type: 'page', pageNumber: p.pageNumber, pageIndex: curPageIdx,
              pageFilename: p.pageFilename || null,
              text: p.text, rawText: rawLine, ocrBox: null
            };
          }
          if (p.type === 'note') {
            return {
              id: (prevItem && prevItem.type === 'note') ? prevItem.id : uid('line'),
              type: 'note', pageIndex: curPageIdx, text: p.text, rawText: rawLine, ocrBox: null
            };
          }
          const keepPrev = prevItem && prevItem.type === 'line' && prev.length === rawArr.length;
          const item = {
            id: keepPrev ? prevItem.id : uid('line'),
            type: 'line',
            pageIndex: keepPrev && prevItem.pageIndex !== undefined ? prevItem.pageIndex : curPageIdx,
            rawText: rawLine,
            text: p.text,
            ocrBox: keepPrev ? prevItem.ocrBox : null,
            styleId: p.matchedStyleId || (keepPrev ? prevItem.styleId : null),
            prefix: p.matchedPrefix || ''
          };
          if (keepPrev) {
            const linked = state.layers.find(l => l.lineIndex === idx);
            if (linked && linked.text !== item.text) {
              linked.text = item.text;
              computeLayerLayout(linked, false);
            }
          }
          return item;
        });
        state.scriptLines = nextLines;
        state.activeLineIndex = clamp(state.activeLineIndex, 0, Math.max(0, nextLines.length - 1));
        updateActiveScriptHeaderUI();
        renderScriptGutterOnly();
        render();
      }

      function renderScriptUI() {
        updateActiveScriptHeaderUI();
        const ed = $('scriptUnifiedEditor');
        if (ed && !isSyncingScriptEditor) {
          const textVal = state.scriptLines.map(serializeScriptItemLine).join('\n');
          if (ed.value !== textVal) {
            const prevScroll = ed.scrollTop;
            ed.value = textVal;
            ed.scrollTop = prevScroll;
          }
        }
        renderScriptGutterOnly();
      }

      function insertMultiLineScriptAt(startIdx, rawText, replaceCurrent = false) {
        const lines = String(rawText || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        if (!lines.length) return;
        let curPageIdx = state.activePageIndex;
        const created = [];
        lines.forEach(rawLine => {
          const cleanRaw = rawLine.replace(/\s*\\n\s*/g, '\n');
          const p = parseLineWithPrefix(cleanRaw);
          if (p.type === 'page') {
            const matchedIdx = (p.pageFilename && typeof matchLoadedPageIndexForFilename === 'function')
              ? matchLoadedPageIndexForFilename(p.pageFilename, Math.max(0, p.pageNumber - 1))
              : Math.max(0, p.pageNumber - 1);
            curPageIdx = matchedIdx >= 0 ? matchedIdx : Math.max(0, p.pageNumber - 1);
            created.push({ id: uid('line'), type: 'page', pageNumber: p.pageNumber, pageIndex: curPageIdx, pageFilename: p.pageFilename || null, text: p.text, rawText: cleanRaw, ocrBox: null });
          } else if (p.type === 'note') {
            created.push({ id: uid('line'), type: 'note', pageIndex: curPageIdx, text: p.text, rawText: cleanRaw, ocrBox: null });
          } else {
            created.push({
              id: uid('line'), type: 'line', pageIndex: curPageIdx,
              rawText: cleanRaw, text: p.text, ocrBox: null,
              styleId: p.matchedStyleId || null, prefix: p.matchedPrefix || ''
            });
          }
        });
        state.scriptLines.splice(startIdx + (replaceCurrent ? 0 : 1), replaceCurrent ? 1 : 0, ...created);
        state.activeLineIndex = startIdx + (replaceCurrent ? 0 : 1);
        syncAllUI(); render();
        showToast(`${created.length} líneas pegadas al guion.`, 'success');
      }

      function getSelectedStyleFolder() {
        if (!state.styleFolders.length) return null;
        return state.styleFolders.find(f => f.id === state.activeStyleFolderId)
          || state.styleFolders.find(f => state.styles.some(st => st.folderId === f.id))
          || state.styleFolders[0];
      }

      function renderBottomQuickStylesBar() {
        const listEl = $('bottomBarStylesList');
        const sepEl = $('bottomBarStylesSep');
        if (!listEl || !sepEl) return;
        const folder = getSelectedStyleFolder();
        const folderStyles = folder ? state.styles.filter(st => st.folderId === folder.id) : [];
        if (!folder || !folderStyles.length) {
          sepEl.hidden = true;
          listEl.innerHTML = '';
          return;
        }
        sepEl.hidden = false;
        listEl.innerHTML = '';
        folderStyles.forEach((st) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'bottom-style-pill' + (state.activeStyleId === st.id ? ' active' : '');
          btn.title = `${folder.name} / ${st.name}${st.prefix ? ' (' + st.prefix + ')' : ''} — Clic para aplicar`;
          const prefixHtml = st.prefix ? `<span class="bottom-style-prefix">${escapeHtml(st.prefix)}</span>` : '';
          btn.innerHTML = `${prefixHtml}<span>${escapeHtml(folder.name)} / ${escapeHtml(st.name)}</span>`;
          btn.addEventListener('click', () => applyStylePreset(st));
          listEl.appendChild(btn);
        });
      }

      function renderStylesUI() {
        const wrap = $('stylesGrid');
        wrap.innerHTML = '';

        if ($('lblStylesDrawerTitle')) {
          $('lblStylesDrawerTitle').textContent = `Estilos (${state.styles.length})`;
        }

        if (!state.styleFolders.length) {
          wrap.innerHTML = `<div class="styles-empty-hint">Añade estilos para aplicar al texto pegado: <strong>+</strong> abajo, o importa una biblioteca (.json / .asl / .tpl).</div>`;
          renderBottomQuickStylesBar();
          return;
        }

        const activeFolder = getSelectedStyleFolder();
        if (activeFolder && state.activeStyleFolderId !== activeFolder.id) {
          state.activeStyleFolderId = activeFolder.id;
        }

        state.styleFolders.forEach((folder) => {
          const folderStyles = state.styles.filter(st => st.folderId === folder.id);
          const isSelectedFolder = folder.id === state.activeStyleFolderId;
          const box = document.createElement('div');
          box.className = 'style-folder' + (folder.collapsed ? ' collapsed' : '') + (isSelectedFolder ? ' active-folder' : '');

          const hdr = document.createElement('div');
          hdr.className = 'style-folder-hdr';
          hdr.title = 'Clic selecciona esta carpeta para la barra rápida inferior (clic otra vez pliega/despliega)';
          hdr.innerHTML = `<span style="display:flex;align-items:center;gap:4px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><i data-lucide="${folder.collapsed ? 'folder' : 'folder-open'}" width="12" height="12" style="flex-shrink:0;"></i> <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(folder.name)}</span></span><span class="style-folder-actions"><span>${folderStyles.length}</span><button type="button" class="style-folder-del" title="Eliminar carpeta"><i data-lucide="x" width="11" height="11"></i></button></span>`;
          hdr.addEventListener('click', (e) => {
            if (e.target.closest('.style-folder-del')) {
              e.stopPropagation();
              state.styles = state.styles.filter(st => st.folderId !== folder.id);
              state.styleFolders = state.styleFolders.filter(f => f.id !== folder.id);
              if (state.activeStyleFolderId === folder.id) {
                state.activeStyleFolderId = state.styleFolders[0]?.id || '';
              }
              if (!state.styles.some(st => st.id === state.activeStyleId)) state.activeStyleId = '';
              saveStylesToStorage();
              renderStylesUI();
              showToast(`Carpeta "${folder.name}" eliminada.`, 'info');
              return;
            }
            const switchedFolder = state.activeStyleFolderId !== folder.id;
            if (switchedFolder) {
              state.activeStyleFolderId = folder.id;
              folder.collapsed = false;
              rebindScriptLinesToActiveFolder();
            } else {
              folder.collapsed = !folder.collapsed;
            }
            saveStylesToStorage();
            syncAllUI();
            if (switchedFolder) {
              showToast(`Carpeta activa: «${folder.name}» (sus prefijos se aplicarán en Auto-OCR y Pegar).`, 'info');
            }
          });
          box.appendChild(hdr);

          const body = document.createElement('div');
          body.className = 'style-folder-body';
          if (folderStyles.length === 0) {
            body.innerHTML = `<span style="font-size:10.5px;color:var(--text-dim);padding:2px 4px;">Carpeta vacía</span>`;
          } else {
            folderStyles.forEach((st) => {
              const chip = document.createElement('div');
              chip.className = 'style-chip' + (state.activeStyleId === st.id ? ' active' : '');
              chip.title = (st.prefix ? `Prefijo: ${st.prefix} · ` : '') + 'Clic aplica · ✎ o clic derecho edita';
              chip.innerHTML = `<span class="style-dot" style="background:${st.dot || '#a882ff'}"></span><span>${escapeHtml(st.name)}</span>${st.prefix ? `<span class="style-chip-prefix">${escapeHtml(st.prefix)}</span>` : ''}<button type="button" class="style-chip-edit" title="Editar estilo"><i data-lucide="pencil" width="10" height="10"></i></button>`;
              chip.addEventListener('click', (e) => {
                if (e.target.closest('.style-chip-edit')) { e.stopPropagation(); openStyleEditorModal(st); return; }
                applyStylePreset(st);
              });
              chip.addEventListener('contextmenu', (e) => { e.preventDefault(); openStyleEditorModal(st); });
              body.appendChild(chip);
            });
          }
          box.appendChild(body);
          wrap.appendChild(box);
        });
        renderBottomQuickStylesBar();
        if (window.lucide) window.lucide.createIcons();
      }

      function applyStylePreset(st) {
        // Applying a style card switches its typography, while preserving sticky AA (Mayúsculas) if locked ON
        const keepUpper = state.lockedTopProps && state.lockedTopProps.uppercase !== undefined ? state.lockedTopProps.uppercase : undefined;
        state.lockedTopProps = keepUpper !== undefined ? { uppercase: keepUpper } : {};
        state.activeStyleId = st.id;
        if (st.folderId) state.activeStyleFolderId = st.folderId;
        state.toolStyle = resolveStyleWithTopLocks(st);
        if (state.textMode !== 'multibubble') state.textMode = st.mode || state.textMode;
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style = resolveStyleWithTopLocks(st);
          if (st.mode) { sel.mode = st.mode; sel.perspectiveEnabled = st.mode === 'perspective'; }
          computeLayerLayout(sel, true);
          pushHistory(`Estilo "${st.name}"`);
        }
        saveStylesToStorage();
        syncAllUI(); render();
      }

      function renderPagesUI() {
        const list = $('pagesListContainer');
        $('lblPageTotal').textContent = String(state.pages.length);
        $('lblPageIndicator').textContent = state.pages.length ? `Pág ${state.activePageIndex + 1} / ${state.pages.length}` : '0 págs';
        const activePg = state.pages[state.activePageIndex];
        if ($('lblCenterDocName')) $('lblCenterDocName').textContent = activePg ? activePg.name : state.imageName;

        // Capishot Document Tab Strip above canvas
        const tabsBar = $('docTabsBar');
        if (tabsBar) {
          tabsBar.innerHTML = '';
          state.pages.forEach((pg, idx) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'doc-tab' + (idx === state.activePageIndex ? ' active' : '');
            tab.title = `${pg.name} (${pg.imgWidth}×${pg.imgHeight} px)`;
            tab.innerHTML = `
              <span class="doc-tab-name">${escapeHtml(pg.name)}</span>
              <span class="doc-tab-meta">${pg.imgWidth}×${pg.imgHeight}</span>
              ${pg.rawCanvas ? '<span class="doc-tab-raw-dot" title="RAW adjunto"></span>' : ''}
              <span class="doc-tab-close" role="button" title="Eliminar imagen">×</span>
            `;
            tab.addEventListener('click', (e) => {
              if (e.target.closest('.doc-tab-close')) { e.stopPropagation(); deletePageAt(idx); return; }
              switchToPage(idx);
            });
            tabsBar.appendChild(tab);
          });
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'doc-tab-add';
          addBtn.title = 'Cargar más páginas…';
          addBtn.innerHTML = '<i data-lucide="plus" width="13" height="13"></i>';
          addBtn.addEventListener('click', () => $('fileImageInput').click());
          tabsBar.appendChild(addBtn);
        }

        list.innerHTML = '';
        state.pages.forEach((pg, idx) => {
          const card = document.createElement('div');
          card.className = 'page-card' + (idx === state.activePageIndex ? ' active' : '');
          card.innerHTML = `
            <div style="min-width:0;flex:1;">
              <div class="page-card-title">${idx + 1}. ${escapeHtml(pg.name)}</div>
              <div class="page-card-meta">${pg.imgWidth}×${pg.imgHeight} · ${pg.layers.length} capas · ${pg.rawCanvas ? 'RAW listo' : 'Sin RAW'}</div>
            </div>
            <button type="button" class="page-card-del" title="Eliminar imagen">×</button>
          `;
          card.addEventListener('click', (e) => {
            if (e.target.closest('.page-card-del')) { e.stopPropagation(); deletePageAt(idx); return; }
            switchToPage(idx);
          });
          list.appendChild(card);
        });
      }

      function renderWatermarkLibraryUI() {
        const fillSlot = (containerId, list, kind) => {
          const box = $(containerId);
          if (!box) return;
          box.innerHTML = '';
          if (!list.length) {
            box.innerHTML = `<div style="font-size:10.5px;color:var(--text-dim);padding:6px;text-align:center;">Sube tus PNG transparentes con «+ PNG».</div>`;
            return;
          }
          const activeId = kind === 'banner' ? state.wmLibrary.activeBannerId : state.wmLibrary.activeLogoId;
          list.forEach(asset => {
            const isAct = asset.id === activeId;
            const row = document.createElement('div');
            row.className = 'wm-variant-row' + (isAct ? ' active' : '');
            row.innerHTML = `
              <div class="wm-thumb-box"><img src="${asset.dataUrl}" alt="${escapeHtml(asset.name)}"></div>
              <div class="wm-variant-info">
                <input class="wm-variant-name" type="text" value="${escapeHtml(asset.name)}" title="Nombre o variante de color">
                <div class="wm-variant-meta">
                  <span>Escala</span>
                  <input class="wm-scale-inp" type="number" min="5" max="300" value="${Math.round(asset.scale || (kind === 'banner' ? 45 : 25))}">
                  <span>%</span>
                </div>
              </div>
              <div style="display:flex;gap:3px;">
                <button class="btn ${isAct ? 'active' : ''}" data-wact="use" style="height:22px;padding:0 6px;font-size:10px;" title="Activar como predeterminada">${isAct ? '✓' : 'Usar'}</button>
                <button class="btn" data-wact="add" style="height:22px;padding:0 6px;font-size:10px;" title="Añadir otra copia movible en esta página">+ Pegar</button>
                <button class="layer-mini-btn danger" data-wact="del" title="Quitar variante"><i data-lucide="trash-2" width="11" height="11"></i></button>
              </div>
            `;
            row.querySelector('.wm-variant-name').addEventListener('change', (e) => {
              asset.name = e.target.value.trim() || asset.name;
              saveWatermarkLibraryToStorage();
            });
            row.querySelector('.wm-scale-inp').addEventListener('change', (e) => {
              const v = clamp(Number(e.target.value) || 35, 5, 300);
              asset.scale = v;
              saveWatermarkLibraryToStorage();
              const existing = state.layers.find(l => isWatermarkLayer(l) && l.assetId === asset.id);
              if (existing) {
                const natW = asset.naturalW || 200, natH = asset.naturalH || 200;
                existing.w = Math.max(24, Math.round(natW * v / 100));
                existing.h = Math.max(24, Math.round(natH * v / 100));
                existing.wmScale = v;
                render();
              }
            });
            row.querySelector('[data-wact="use"]').addEventListener('click', () => {
              if (kind === 'banner') state.wmLibrary.activeBannerId = asset.id;
              else state.wmLibrary.activeLogoId = asset.id;
              saveWatermarkLibraryToStorage();
              const placed = createOrUpdateWatermarkLayerOnList(state.layers, state.imgWidth, state.imgHeight, asset, { replaceSameKind: true });
              if (placed) setSingleSelectedLayer(placed.id);
              pushHistory(`Colocar ${kind === 'banner' ? 'Banner' : 'Logo'}`);
              syncAllUI(); render();
              showToast(`${kind === 'banner' ? 'Banner' : 'Logo'} «${asset.name}» activado.`, 'success');
            });
            row.querySelector('[data-wact="add"]').addEventListener('click', () => {
              const placed = createOrUpdateWatermarkLayerOnList(state.layers, state.imgWidth, state.imgHeight, asset, { replaceSameKind: false });
              if (placed) setSingleSelectedLayer(placed.id);
              pushHistory(`Añadir copia ${kind === 'banner' ? 'Banner' : 'Logo'}`);
              syncAllUI(); render();
              showToast(`Copia adicional de «${asset.name}» añadida. Arrástrala donde necesites.`, 'success');
            });
            row.querySelector('[data-wact="del"]').addEventListener('click', () => {
              if (kind === 'banner') {
                state.wmLibrary.banners = state.wmLibrary.banners.filter(x => x.id !== asset.id);
                if (state.wmLibrary.activeBannerId === asset.id) state.wmLibrary.activeBannerId = state.wmLibrary.banners[0]?.id || '';
              } else {
                state.wmLibrary.logos = state.wmLibrary.logos.filter(x => x.id !== asset.id);
                if (state.wmLibrary.activeLogoId === asset.id) state.wmLibrary.activeLogoId = state.wmLibrary.logos[0]?.id || '';
              }
              saveWatermarkLibraryToStorage();
              renderWatermarkLibraryUI();
            });
            box.appendChild(row);
          });
        };
        fillSlot('wmBannerList', state.wmLibrary.banners, 'banner');
        fillSlot('wmLogoList', state.wmLibrary.logos, 'logo');
        if (window.lucide) window.lucide.createIcons();
      }

      function renderLayersUI() {
        const container = $('layersContainer');
        const selListNow = getSelectedLayers();
        const totalCount = state.layers.length + (state.bgCanvas ? 1 : 0);
        $('lblLayerCount').textContent = selListNow.length > 1 ? `${totalCount} · ${selListNow.length} sel.` : String(totalCount);
        container.innerHTML = '';

        for (let i = state.layers.length - 1; i >= 0; i--) {
          const layer = state.layers[i];
          const el = document.createElement('div');
          const isWm = isWatermarkLayer(layer);
          const isSel = isLayerSelected(layer.id);
          el.className = 'layer-item' + (isSel ? ' selected' : '') + (layer.locked ? ' locked-row' : '') + (!layer.visible ? ' hidden-row' : '');
          el.dataset.layerId = layer.id;
          const modeTag = isWm
            ? (layer.wmKind === 'banner' ? `Banner · ${Math.round(layer.wmOpacity ?? 88)}%` : `Logo · ${Math.round(layer.wmOpacity ?? 88)}%`)
            : (layer.perspectiveEnabled ? 'Persp. 4pts' : layer.mode === 'bubble' ? 'Globo' : layer.mode === 'narration' ? 'Narración' : 'SFX/Flotante');
          const fxBadge = (!isWm && layer.style.fx && (layer.style.fx.gradEnabled || layer.style.fx.patternEnabled || layer.style.fx.shadowEnabled || layer.style.fx.glowEnabled || layer.style.fx.motionEnabled)) ? ' · fx' : '';
          const warpBadge = (!isWm && layer.style.warp && layer.style.warp.type !== 'none') ? ' · warp' : '';
          const thumbText = isWm ? (layer.wmKind === 'banner' ? 'BN' : 'LG') : (layer.perspectiveEnabled ? '4P' : 'T');
          let statusBadges = '';
          if (layer.locked || !layer.visible) {
            statusBadges = `<div class="layer-status-badges">` +
              (layer.locked ? `<span class="layer-status-badge is-locked"><i data-lucide="lock" width="10" height="10"></i></span>` : '') +
              (!layer.visible ? `<span class="layer-status-badge"><i data-lucide="eye-off" width="10" height="10"></i></span>` : '') +
              `</div>`;
          }
          el.innerHTML = `
            <div class="layer-thumb" style="${(layer.perspectiveEnabled || isWm) ? 'color:var(--pink);' : ''}">${thumbText}</div>
            <div class="layer-info">
              <div class="layer-name">${escapeHtml(layer.text)}</div>
              <div class="layer-sub">${modeTag}${fxBadge}${warpBadge}</div>
            </div>
            ${statusBadges}
          `;
          el.addEventListener('click', (e) => {
            if (suppressNextLayerClick) { suppressNextLayerClick = false; return; }
            if (e.shiftKey && state.selectedLayerId) {
              const anchorIdx = state.layers.findIndex(l => l.id === state.selectedLayerId);
              const curIdx = state.layers.findIndex(l => l.id === layer.id);
              if (anchorIdx >= 0 && curIdx >= 0) {
                const lo = Math.min(anchorIdx, curIdx), hi = Math.max(anchorIdx, curIdx);
                state.selectedLayerIds = state.layers.slice(lo, hi + 1).map(l => l.id);
              } else {
                setSingleSelectedLayer(layer.id);
              }
            } else if (e.ctrlKey || e.metaKey) {
              const curSet = new Set(getSelectedLayers().map(l => l.id));
              if (curSet.has(layer.id)) {
                curSet.delete(layer.id);
                state.selectedLayerIds = Array.from(curSet);
                state.selectedLayerId = state.selectedLayerIds[state.selectedLayerIds.length - 1] || null;
              } else {
                curSet.add(layer.id);
                state.selectedLayerIds = Array.from(curSet);
                state.selectedLayerId = layer.id;
              }
            } else {
              setSingleSelectedLayer(layer.id);
            }
            if (layer.lineIndex !== null && layer.lineIndex < state.scriptLines.length) state.activeLineIndex = layer.lineIndex;
            syncAllUI(); render();
          });
          el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isLayerSelected(layer.id)) {
              setSingleSelectedLayer(layer.id);
              syncAllUI(); render();
            }
            openLayerContextMenu(e.clientX, e.clientY);
          });
          container.appendChild(el);
        }

        if (state.bgCanvas) {
          const bgEl = document.createElement('div');
          bgEl.className = 'layer-item bg-layer';
          bgEl.innerHTML = `<div class="layer-thumb" style="color:var(--pink);">IMG</div><div class="layer-info"><div class="layer-name">${escapeHtml(state.imageName)}</div><div class="layer-sub">Fondo · ${state.imgWidth}×${state.imgHeight}</div></div>`;
          container.appendChild(bgEl);
        }
        const selIdx = state.layers.findIndex(l => l.id === state.selectedLayerId);
        const selLayer = selIdx >= 0 ? state.layers[selIdx] : null;
        if ($('btnLayerVis')) {
          const bVis = $('btnLayerVis');
          bVis.disabled = !selLayer;
          const isHidden = !!(selLayer && !selLayer.visible);
          bVis.classList.toggle('is-active', isHidden);
          bVis.setAttribute('data-tip', isHidden ? 'Mostrar capa seleccionada' : 'Ocultar capa seleccionada');
          bVis.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}" width="12" height="12"></i>`;
        }
        if ($('btnLayerLock')) {
          const bLock = $('btnLayerLock');
          bLock.disabled = !selLayer;
          const isLocked = !!(selLayer && selLayer.locked);
          bLock.classList.toggle('is-active', isLocked);
          bLock.setAttribute('data-tip', isLocked ? 'Desbloquear capa seleccionada' : 'Bloquear capa seleccionada');
          bLock.innerHTML = `<i data-lucide="${isLocked ? 'lock' : 'unlock'}" width="12" height="12"></i>`;
        }
        if ($('btnLayerDuplicate')) $('btnLayerDuplicate').disabled = selIdx < 0;
        if ($('btnLayersFooterDel')) $('btnLayersFooterDel').disabled = selIdx < 0;
        if ($('btnClearLayers')) $('btnClearLayers').disabled = state.layers.length === 0;
        if (window.lucide) window.lucide.createIcons();
      }

      function renderHistoryUI() {
        const list = $('historyList');
        $('lblHistoryCount').textContent = String(state.history.length);
        $('btnUndo').disabled = state.historyIndex <= 0;
        $('btnRedo').disabled = state.historyIndex >= state.history.length - 1;
        if ($('btnHistUndo')) $('btnHistUndo').disabled = state.historyIndex <= 0;
        if ($('btnHistRedo')) $('btnHistRedo').disabled = state.historyIndex >= state.history.length - 1;
        list.innerHTML = '';
        state.history.forEach((entry, idx) => {
          const item = document.createElement('div');
          item.className = 'history-item' + (idx === state.historyIndex ? ' current' : '');
          item.textContent = `${idx + 1}. ${entry.label}`;
          item.addEventListener('click', () => restoreHistory(idx));
          list.appendChild(item);
        });
        list.scrollTop = list.scrollHeight;
      }

      function updateStatusBar(cursorImg) {
        $('lblZoomPct').textContent = `${Math.round(state.zoom * 100)}%`;
        $('lblImageDims').textContent = `${state.imgWidth} × ${state.imgHeight} px`;
        if (cursorImg) $('lblCursorPos').textContent = `X: ${Math.round(cursorImg.x)} · Y: ${Math.round(cursorImg.y)}`;
      }

      function syncAllUI() {
        syncToolbarUI();
        renderScriptUI();
        renderStylesUI();
        renderPagesUI();
        renderWatermarkLibraryUI();
        renderLayersUI();
        renderHistoryUI();
        updateStatusBar();
      }

      // ============================================================
      // CANVAS HIT TESTING & INTERACTION
      // ============================================================
      function isCoarsePointer() {
        return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && window.innerWidth <= 960);
      }

      function hitTestQuadCorner(ix, iy) {
        const sel = getSelectedLayer();
        if (!sel || !sel.visible || sel.locked || !sel.perspectiveEnabled || !sel.quad) return null;
        const ox = sel.offsetX || 0, oy = sel.offsetY || 0, tol = (isCoarsePointer() ? 24 : 14) / state.zoom;
        for (let i = 0; i < 4; i++) if (Math.hypot(ix - (sel.quad[i].x + ox), iy - (sel.quad[i].y + oy)) <= tol) return { layer: sel, cornerIdx: i };
        return null;
      }

      function hitTestRotationHandle(ix, iy) {
        const sel = getSelectedLayer();
        if (!sel || !sel.visible || sel.locked || sel.perspectiveEnabled || (!isWatermarkLayer(sel) && !sel.layout)) return null;
        const h = getRotationHandlePos(sel);
        return Math.hypot(ix - h.x, iy - h.y) <= (isCoarsePointer() ? 22 : 13) / state.zoom ? { layer: sel, cx: h.cx, cy: h.cy } : null;
      }

      function hitTestWatermarkCorner(ix, iy) {
        const sel = getSelectedLayer();
        if (!sel || !sel.visible || sel.locked || !isWatermarkLayer(sel)) return null;
        const b = getLayerVisualBounds(sel);
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        const rot = ((sel.transform && sel.transform.rotation) || 0) * Math.PI / 180;
        const cos = Math.cos(rot), sin = Math.sin(rot);
        const tol = (isCoarsePointer() ? 24 : 14) / state.zoom;
        const corners = [
          { name: 'nw', lx: -b.w / 2, ly: -b.h / 2 },
          { name: 'ne', lx: b.w / 2, ly: -b.h / 2 },
          { name: 'se', lx: b.w / 2, ly: b.h / 2 },
          { name: 'sw', lx: -b.w / 2, ly: b.h / 2 }
        ];
        for (const c of corners) {
          const wx = cx + c.lx * cos - c.ly * sin;
          const wy = cy + c.lx * sin + c.ly * cos;
          if (Math.hypot(ix - wx, iy - wy) <= tol) {
            return { layer: sel, corner: c.name, cx, cy, startDist: Math.max(10, Math.hypot(ix - cx, iy - cy)), origW: sel.w, origH: sel.h, origX: sel.x, origY: sel.y, origScale: sel.wmScale || 45 };
          }
        }
        return null;
      }

      function getResizeCursorForHandle(handle, rotDeg) {
        const baseAngles = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 };
        const ang = (((baseAngles[handle] || 0) + (rotDeg || 0)) % 180 + 180) % 180;
        if (ang < 22.5 || ang >= 157.5) return 'ew-resize';
        if (ang < 67.5) return 'nwse-resize';
        if (ang < 112.5) return 'ns-resize';
        return 'nesw-resize';
      }

      function hitTestTextResizeHandle(ix, iy) {
        const sel = getSelectedLayer();
        if (!sel || !sel.visible || sel.locked || isWatermarkLayer(sel) || sel.perspectiveEnabled || !sel.layout) return null;
        const b = getLayerVisualBounds(sel);
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        const rot = ((sel.transform && sel.transform.rotation) || 0) * Math.PI / 180;
        const cos = Math.cos(rot), sin = Math.sin(rot);
        const tol = (isCoarsePointer() ? 24 : 13) / state.zoom;
        const handles = [
          { name: 'e',  lx:  b.w / 2, ly: 0 },
          { name: 'w',  lx: -b.w / 2, ly: 0 },
          { name: 'nw', lx: -b.w / 2, ly: -b.h / 2 },
          { name: 'ne', lx:  b.w / 2, ly: -b.h / 2 },
          { name: 'se', lx:  b.w / 2, ly:  b.h / 2 },
          { name: 'sw', lx: -b.w / 2, ly:  b.h / 2 }
        ];
        const ox = sel.offsetX || 0, oy = sel.offsetY || 0;
        for (const h of handles) {
          const wx = cx + h.lx * cos - h.ly * sin;
          const wy = cy + h.lx * sin + h.ly * cos;
          if (Math.hypot(ix - wx, iy - wy) <= tol) {
            let origBox;
            if (sel.mode === 'narration') {
              origBox = { x: sel.x, y: sel.y, w: Math.max(24, sel.w), h: Math.max(16, sel.h) };
            } else if (sel.mode === 'floating') {
              if (sel.ocrBox) {
                origBox = { x: sel.ocrBox.x, y: sel.ocrBox.y, w: Math.max(24, sel.ocrBox.w), h: Math.max(16, sel.ocrBox.h) };
              } else {
                origBox = { x: b.x - ox, y: b.y - oy, w: Math.max(24, b.w), h: Math.max(16, b.h) };
              }
            } else {
              // bubble
              origBox = { x: b.x - ox, y: b.y - oy, w: Math.max(24, b.w), h: Math.max(16, b.h) };
            }
            return {
              layer: sel,
              handle: h.name,
              startPt: { x: ix, y: iy },
              rot,
              origBox,
              origOffsetX: ox,
              origOffsetY: oy,
              moved: false
            };
          }
        }
        return null;
      }

      function hitTestLayer(ix, iy) {
        for (let i = state.layers.length - 1; i >= 0; i--) {
          const l = state.layers[i];
          if (!l.visible) continue;
          if (!isWatermarkLayer(l) && !l.layout) continue;
          const ox = l.offsetX || 0, oy = l.offsetY || 0;
          if (isWatermarkLayer(l)) {
            const cx = l.x + ox + l.w / 2, cy = l.y + oy + l.h / 2;
            const rot = -((l.transform && l.transform.rotation) || 0) * Math.PI / 180;
            const dx = ix - cx, dy = iy - cy;
            const lx = dx * Math.cos(rot) - dy * Math.sin(rot);
            const ly = dx * Math.sin(rot) + dy * Math.cos(rot);
            if (Math.abs(lx) <= l.w / 2 + 8 && Math.abs(ly) <= l.h / 2 + 8) return l;
          } else if (l.perspectiveEnabled && l.quad) {
            const xs = l.quad.map(p => p.x + ox), ys = l.quad.map(p => p.y + oy);
            if (ix >= Math.min(...xs) - 8 && ix <= Math.max(...xs) + 8 && iy >= Math.min(...ys) - 8 && iy <= Math.max(...ys) + 8) return l;
          } else {
            const bx = l.mode === 'floating' ? l.layout.bbox.x : l.x, by = l.mode === 'floating' ? l.layout.bbox.y : l.y;
            const bw = l.mode === 'floating' ? l.layout.bbox.w : l.w, bh = l.mode === 'floating' ? l.layout.bbox.h : l.h;
            if (ix >= bx + ox - 8 && ix <= bx + ox + bw + 8 && iy >= by + oy - 8 && iy <= by + oy + bh + 8) return l;
          }
        }
        return null;
      }

      let inlineEditingNewPlaceholder = false;
      let inlineEditorOrigText = '';
      let caretBlinkTimer = null;
      let lastInlineClickTime = 0;
      let inlineClickStreak = 0;

      function stopCaretBlink() {
        if (caretBlinkTimer) { clearInterval(caretBlinkTimer); caretBlinkTimer = null; }
        state.caretBlinkOn = true;
      }

      function resetCaretBlink() {
        stopCaretBlink();
        state.caretBlinkOn = true;
        if (state.editingLayerId && state.inlineCanvasEdit) {
          caretBlinkTimer = setInterval(() => {
            if (!state.editingLayerId || !state.inlineCanvasEdit) { stopCaretBlink(); return; }
            state.caretBlinkOn = !state.caretBlinkOn;
            render();
          }, 530);
        }
      }

      function positionInlineEditorOverlay(layer) {
        const editor = $('inlineEditor'), ta = $('inlineEditorTextarea');
        const s = layer.style;
        const isPersp = !!(layer.perspectiveEnabled && layer.quad);
        const b = getLayerVisualBounds(layer);
        const topLeft = imageToScreen(b.x, b.y);
        const stageW = stage.clientWidth || 800;
        const stageH = stage.clientHeight || 600;

        if (!isPersp) {
          // TRUE CANVAS TEXT EDITING: native textarea stays 100% invisible (zero ghost text, zero HTML reflow!)
          editor.style.left = clamp(Math.round(topLeft.x), 8, Math.max(8, stageW - 12)) + 'px';
          editor.style.top = clamp(Math.round(topLeft.y), 8, Math.max(8, stageH - 12)) + 'px';
          editor.style.width = '2px';
          editor.style.height = '2px';
          editor.style.transform = '';
          editor.style.overflow = 'hidden';
          editor.style.pointerEvents = 'none';
          ta.style.opacity = '0';
          ta.style.pointerEvents = 'none';
          return;
        }

        const fontPx = Math.max(13, (layer.layout ? layer.layout.fontSize : s.fontSize) * state.zoom);
        const screenW = Math.min(stageW - 24, Math.max(150, b.w * state.zoom + 24));
        const screenH = Math.min(stageH - 24, Math.max(fontPx * 1.75 + 14, b.h * state.zoom + 18));
        editor.style.left = clamp(Math.round(topLeft.x - 12), 10, Math.max(10, stageW - screenW - 10)) + 'px';
        editor.style.top = clamp(Math.round(topLeft.y - 6), 10, Math.max(10, stageH - screenH - 10)) + 'px';
        editor.style.width = Math.round(screenW) + 'px';
        editor.style.height = Math.round(screenH) + 'px';
        editor.style.transform = '';
        editor.style.overflow = 'visible';
        editor.style.pointerEvents = 'auto';
        ta.style.fontSize = fontPx.toFixed(1) + 'px';
        ta.style.opacity = '1';
        ta.style.pointerEvents = 'auto';
      }

      function selectWordAtIndex(str, idx) {
        const s = str || '';
        const n = s.length;
        if (!n) return [0, 0];
        let pos = clamp(idx, 0, n - 1);
        const isWord = (c) => /[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\x27-]/.test(c);
        if (!isWord(s[pos]) && pos > 0 && isWord(s[pos - 1])) pos--;
        if (!isWord(s[pos])) return [pos, Math.min(n, pos + 1)];
        let a = pos, b = pos + 1;
        while (a > 0 && isWord(s[a - 1])) a--;
        while (b < n && isWord(s[b])) b++;
        return [a, b];
      }

      function openInlineEditor(layer, opts = {}) {
        state.editingLayerId = layer.id;
        state.textSelection = null;
        state.draggingInlineSelect = null;
        inlineEditingNewPlaceholder = !!opts.isNewFreeType;
        inlineEditorOrigText = layer.text || '';
        const editor = $('inlineEditor'), ta = $('inlineEditorTextarea');
        const s = layer.style;
        const isPersp = !!(layer.perspectiveEnabled && layer.quad);

        state.inlineCanvasEdit = !isPersp;
        state.inlineLivePreview = !isPersp;

        ta.value = layer.text || '';
        positionInlineEditorOverlay(layer);

        if (isPersp) {
          ta.style.fontFamily = `"${s.fontFamily}", sans-serif`;
          ta.style.fontWeight = s.bold ? '700' : '400';
          ta.style.fontStyle = s.italic ? 'italic' : 'normal';
          ta.style.textTransform = s.uppercase ? 'uppercase' : 'none';
          ta.style.textAlign = normalizeAlign(s.align);
          ta.style.lineHeight = String(s.lineHeight || 1.16);
          const textColor = (s.fx && s.fx.gradEnabled && s.fx.gradColor1) ? s.fx.gradColor1 : (s.color || '#14141d');
          const rgb = hexToRgbObj(textColor);
          const lum = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
          ta.style.color = textColor;
          ta.style.textShadow = s.strokeEnabled && s.strokeWidth > 0 ? `0 0 2px ${s.strokeColor}` : 'none';
          ta.style.background = lum > 155 ? 'rgba(18, 18, 26, 0.90)' : 'rgba(255, 255, 255, 0.92)';
          ta.style.caretColor = lum > 155 ? '#ffffff' : '#7c5cff';
          ta.style.border = '1.5px solid #8b6ce8';
          ta.style.padding = '5px 7px';
        }

        editor.style.display = 'block';
        ta.focus({ preventScroll: true });
        if (opts.selectAll) {
          ta.setSelectionRange(0, ta.value.length);
          state.inlineCaretAnchor = 0;
        } else if (!isPersp && opts.clickPt) {
          const caretIdx = hitTestInlineTextCaret(layer, opts.clickPt.x, opts.clickPt.y);
          ta.setSelectionRange(caretIdx, caretIdx);
          state.inlineCaretAnchor = caretIdx;
        } else {
          ta.setSelectionRange(ta.value.length, ta.value.length);
          state.inlineCaretAnchor = ta.value.length;
        }
        captureInlineTextSelection();
        resetCaretBlink();
        render();
      }

      function closeInlineEditor(saveChanges) {
        stopCaretBlink();
        const editor = $('inlineEditor');
        if (!state.editingLayerId) { editor.style.display = 'none'; inlineEditingNewPlaceholder = false; return; }
        const layer = state.layers.find(l => l.id === state.editingLayerId);
        const wasNew = inlineEditingNewPlaceholder;
        const origText = inlineEditorOrigText;
        inlineEditingNewPlaceholder = false;
        state.editingLayerId = null;
        state.textSelection = null;
        state.inlineLivePreview = false;
        state.inlineCanvasEdit = false;
        state.draggingInlineSelect = null;
        state.inlineCaretAnchor = null;
        editor.style.display = 'none';
        if (layer) {
          const newText = $('inlineEditorTextarea').value.trim();
          if ((!saveChanges && wasNew) || (wasNew && !newText)) {
            state.layers = state.layers.filter(l => l.id !== layer.id);
            if (isLayerSelected(layer.id)) { state.selectedLayerIds = (state.selectedLayerIds || []).filter(id => id !== layer.id); state.selectedLayerId = state.selectedLayerIds[state.selectedLayerIds.length - 1] || null; }
            syncAllUI();
          } else if (!saveChanges) {
            if (layer.text !== origText) {
              layer.text = origText;
              computeLayerLayout(layer, false);
            }
          } else if (saveChanges) {
            if (newText && (newText !== origText || wasNew)) {
              layer.text = newText;
              if (layer.lineIndex !== null && state.scriptLines[layer.lineIndex]) {
                state.scriptLines[layer.lineIndex].text = newText;
                const pref = state.scriptLines[layer.lineIndex].prefix;
                state.scriptLines[layer.lineIndex].rawText = pref ? `${pref} ${newText}` : newText;
              }
              computeLayerLayout(layer, false);
              pushHistory(wasNew ? 'Escribir en globo' : 'Editar texto');
              syncAllUI();
            } else if (!newText) {
              layer.text = origText;
              computeLayerLayout(layer, false);
            }
          }
        }
        render();
      }

      canvas.addEventListener('mousedown', (e) => {
        if (state.editingLayerId) {
          const editLayer = state.layers.find(l => l.id === state.editingLayerId);
          if (editLayer && state.inlineCanvasEdit && e.button === 0 && !state.spacePressed && !state.panTool && state.activeTool !== 'hand' && state.activeTool !== 'zoom') {
            const clickPt = screenToImage(e.clientX, e.clientY);
            if (isPointInsideEditingLayer(editLayer, clickPt.x, clickPt.y)) {
              e.preventDefault();
              const ta = $('inlineEditorTextarea');
              const idx = hitTestInlineTextCaret(editLayer, clickPt.x, clickPt.y);
              const now = Date.now();
              if (!e.shiftKey && now - lastInlineClickTime < 360) inlineClickStreak++;
              else inlineClickStreak = 1;
              lastInlineClickTime = now;

              if (e.shiftKey) {
                const anchor = state.inlineCaretAnchor != null ? state.inlineCaretAnchor : (ta.selectionStart || 0);
                ta.setSelectionRange(Math.min(anchor, idx), Math.max(anchor, idx));
              } else if (inlineClickStreak >= 3) {
                ta.setSelectionRange(0, ta.value.length);
                state.inlineCaretAnchor = 0;
              } else if (inlineClickStreak === 2) {
                const [wa, wb] = selectWordAtIndex(ta.value, idx);
                ta.setSelectionRange(wa, wb);
                state.inlineCaretAnchor = wa;
              } else {
                ta.setSelectionRange(idx, idx);
                state.inlineCaretAnchor = idx;
                state.draggingInlineSelect = { layerId: editLayer.id, anchorIdx: idx };
              }
              ta.focus({ preventScroll: true });
              captureInlineTextSelection();
              resetCaretBlink();
              render();
              return;
            }
          }
          closeInlineEditor(true);
        }
        if ($('fxPopover').classList.contains('open')) { $('fxPopover').classList.remove('open'); syncToolbarUI(); }

        if (e.button === 1 || state.spacePressed || (e.button === 0 && (state.panTool || state.activeTool === 'hand'))) {
          state.isPanning = true; state.dragStart = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
          canvas.style.cursor = 'grabbing'; return;
        }
        if (e.button !== 0) return;

        // Zoom tool (Z): click zooms in, Alt+click zooms out
        if (state.activeTool === 'zoom') {
          const rect = canvas.getBoundingClientRect();
          zoomCentered(e.altKey ? 1 / 1.25 : 1.25, e.clientX - rect.left, e.clientY - rect.top);
          return;
        }

        const pt = screenToImage(e.clientX, e.clientY);

        // Non-destructive Text Layer Mask / Eraser tool (E)
        if (state.activeTool === 'mask') {
          let target = getSelectedLayer();
          if (!target || !target.visible) {
            const hitForMask = hitTestLayer(pt.x, pt.y);
            if (hitForMask) {
              setSingleSelectedLayer(hitForMask.id);
              target = hitForMask;
            }
          }
          if (!target) {
            showToast('Selecciona primero la capa de texto que quieres enmascarar (o haz clic sobre ella).', 'info');
            return;
          }
          if (target.locked) {
            showToast('Capa bloqueada: desbloquéala en Capas para usar el borrador.', 'info');
            return;
          }
          if (!Array.isArray(target.maskStrokes)) target.maskStrokes = [];
          const effMode = e.altKey
            ? (state.maskBrushMode === 'erase' ? 'restore' : 'erase')
            : state.maskBrushMode;
          const ox = target.offsetX || 0, oy = target.offsetY || 0;
          const stroke = {
            mode: effMode,
            size: state.maskBrushSize || 28,
            hardness: state.maskBrushHardness ?? 85,
            points: [{ x: pt.x - ox, y: pt.y - oy }]
          };
          target.maskStrokes.push(stroke);
          state.drawingMaskStroke = { layer: target, stroke };
          state.maskHoverPt = pt;
          state.maskAltPressed = !!e.altKey;
          syncToolbarUI();
          render();
          return;
        }
        const quadHit = hitTestQuadCorner(pt.x, pt.y);
        if (quadHit) { state.draggingQuadCorner = quadHit; return; }

        const wmCornerHit = hitTestWatermarkCorner(pt.x, pt.y);
        if (wmCornerHit) { state.draggingWmResize = wmCornerHit; return; }

        const textResizeHit = hitTestTextResizeHandle(pt.x, pt.y);
        if (textResizeHit) { state.draggingTextResize = textResizeHit; return; }

        const rotHit = hitTestRotationHandle(pt.x, pt.y);
        if (rotHit) {
          state.draggingRotation = { layer: rotHit.layer, cx: rotHit.cx, cy: rotHit.cy, startAngle: Math.atan2(pt.y - rotHit.cy, pt.x - rotHit.cx), origRot: (rotHit.layer.transform && rotHit.layer.transform.rotation) || 0 };
          return;
        }

        const hit = hitTestLayer(pt.x, pt.y);
        // In Select (V) or Watermark (W) tools, clicking always selects/drags without pasting text!
        const nonPastingTool = state.activeTool === 'select' || state.activeTool === 'watermark';
        if (hit && (nonPastingTool || isWatermarkLayer(hit) || !state.pasteMode || isLayerSelected(hit.id) || e.altKey || e.shiftKey)) {
          if (e.shiftKey) {
            const curSet = new Set(getSelectedLayers().map(l => l.id));
            if (curSet.has(hit.id) && curSet.size > 1) {
              curSet.delete(hit.id);
              state.selectedLayerIds = Array.from(curSet);
              state.selectedLayerId = state.selectedLayerIds[state.selectedLayerIds.length - 1] || null;
              syncAllUI(); render(); return;
            } else {
              curSet.add(hit.id);
              state.selectedLayerIds = Array.from(curSet);
              state.selectedLayerId = hit.id;
            }
          } else if (!isLayerSelected(hit.id)) {
            setSingleSelectedLayer(hit.id);
          } else {
            state.selectedLayerId = hit.id;
          }
          if (!isWatermarkLayer(hit) && hit.lineIndex !== null) state.activeLineIndex = hit.lineIndex;
          if (state.activeTool === 'perspective' && !isWatermarkLayer(hit) && !hit.perspectiveEnabled) {
            hit.mode = 'perspective'; hit.perspectiveEnabled = true;
            computeLayerLayout(hit, false); pushHistory('Perspectiva 4 pts');
          }
          if (hit.locked) {
            showToast('Capa bloqueada: desbloquéala en el panel Capas para moverla.', 'info');
          } else {
            const group = getSelectedLayers().filter(l => !l.locked);
            state.draggingLayer = {
              layer: hit, startX: pt.x, startY: pt.y,
              origOffX: hit.offsetX || 0, origOffY: hit.offsetY || 0,
              group: group.map(l => ({ layer: l, origOffX: l.offsetX || 0, origOffY: l.offsetY || 0 })),
              moved: false, altClonePending: !!e.altKey, cloned: false
            };
          }
          syncAllUI(); render(); return;
        }

        if (pt.x < 0 || pt.y < 0 || pt.x > state.imgWidth || pt.y > state.imgHeight) { setSingleSelectedLayer(null); syncAllUI(); render(); return; }

        if (state.activeTool === 'perspective') {
          const activeItem = state.scriptLines[state.activeLineIndex];
          const isLine = activeItem && activeItem.type === 'line';
          const preset = isLine ? resolveStyleForScriptLine(activeItem) : null;
          createTextLayer({
            text: isLine ? activeItem.text : 'Texto en perspectiva',
            mode: 'perspective', seedX: pt.x, seedY: pt.y,
            ocrBox: null, lineIndex: isLine ? state.activeLineIndex : null,
            styleOverride: resolveStyleWithTopLocks(preset || state.toolStyle)
          });
          advanceToNextDialogueLine();
          pushHistory('Auto-perspectiva');
          showToast('Perspectiva 4 pts detectada sobre la superficie.', 'success');
          syncAllUI(); render(); return;
        }

        if (state.activeTool === 'text') {
          if (state.textMode === 'narration') { state.draggingBoxDraft = { startX: pt.x, startY: pt.y, x: pt.x, y: pt.y, w: 0, h: 0 }; return; }

          // Capishot behavior: when Pegar is OFF, clicking inside any bubble/canvas creates text & opens direct typing immediately!
          if (!state.pasteMode) {
            const actualMode = state.textMode === 'multibubble' ? 'bubble' : state.textMode;
            const layer = createTextLayer({
              text: 'Lorem Ipsum',
              mode: actualMode, seedX: pt.x, seedY: pt.y,
              ocrBox: null, lineIndex: null,
              styleOverride: resolveStyleWithTopLocks(state.toolStyle)
            });
            syncAllUI(); render();
            setTimeout(() => openInlineEditor(layer, { selectAll: true, isNewFreeType: true }), 0);
            return;
          }

          if (state.textMode === 'multibubble') {
            const lobes = detectMultiBubbleLobes(pt.x, pt.y, state.toolStyle.margin, state.tolerance, null);
            if (lobes.length >= 2) {
              const activeItem = state.scriptLines[state.activeLineIndex];
              const isLine = activeItem && activeItem.type === 'line';
              const rawStr = isLine ? activeItem.text : '';
              const explicitParts = rawStr.split(/\s*(?:\||\/\/)\s*/).filter(Boolean);
              let placements = [];

              if (explicitParts.length >= 2) {
                const preset = isLine ? resolveStyleForScriptLine(activeItem) : null;
                const st = resolveStyleWithTopLocks(preset || state.toolStyle);
                placements = lobes.slice(0, explicitParts.length).map((geom, i) => ({
                  geom, text: explicitParts[i], style: st, lineIndex: state.activeLineIndex
                }));
                advanceToNextDialogueLine();
              } else {
                // Collect up to lobes.length consecutive dialogue lines from activeLineIndex
                const lineSlots = [];
                for (let idx = state.activeLineIndex; idx < state.scriptLines.length && lineSlots.length < lobes.length; idx++) {
                  const it = state.scriptLines[idx];
                  if (it.type === 'page' && lineSlots.length > 0) break;
                  if (it.type === 'line') lineSlots.push({ it, idx });
                }
                if (lineSlots.length >= 2) {
                  placements = lineSlots.map(({ it, idx }, i) => {
                    const preset = resolveStyleForScriptLine(it);
                    return { geom: lobes[i], text: it.text, style: resolveStyleWithTopLocks(preset || state.toolStyle), lineIndex: idx };
                  });
                  state.activeLineIndex = lineSlots[lineSlots.length - 1].idx;
                  advanceToNextDialogueLine();
                } else if (lineSlots.length === 1) {
                  // Split one single long line evenly across the detected lobes
                  const words = lineSlots[0].it.text.trim().split(/\s+/).filter(Boolean);
                  const perLobe = Math.max(1, Math.ceil(words.length / lobes.length));
                  const preset = resolveStyleForScriptLine(lineSlots[0].it);
                  const st = resolveStyleWithTopLocks(preset || state.toolStyle);
                  for (let i = 0; i < lobes.length; i++) {
                    const chunk = words.slice(i * perLobe, (i + 1) * perLobe).join(' ');
                    if (chunk) placements.push({ geom: lobes[i], text: chunk, style: st, lineIndex: lineSlots[0].idx });
                  }
                  advanceToNextDialogueLine();
                } else {
                  placements = lobes.map((geom, i) => ({
                    geom, text: `Globo ${i + 1}`, style: resolveStyleWithTopLocks(state.toolStyle), lineIndex: null
                  }));
                }
              }

              placements.forEach(pl => {
                const isNarr = pl.style && pl.style.mode === 'narration';
                const rawB = pl.geom && pl.geom.rawBounds ? { ...pl.geom.rawBounds } : null;
                const lyr = createTextLayer({
                  text: pl.text,
                  mode: isNarr ? 'narration' : 'bubble',
                  seedX: pl.geom.coreCenterX, seedY: pl.geom.coreCenterY,
                  ocrBox: isNarr ? rawB : null,
                  lineIndex: pl.lineIndex, styleOverride: pl.style
                });
                if (isNarr && rawB) {
                  lyr.x = rawB.x; lyr.y = rawB.y; lyr.w = rawB.w; lyr.h = rawB.h;
                  lyr.seedX = rawB.x + rawB.w / 2; lyr.seedY = rawB.y + rawB.h / 2;
                  computeLayerLayout(lyr, false);
                } else {
                  lyr.geometry = pl.geom;
                  computeLayerLayout(lyr, false);
                }
              });
              pushHistory(`Multiglobo (${placements.length} lóbulos)`);
              showToast(`Multiglobo: ${placements.length} globos unidos detectados y typeados.`, 'success');
              syncAllUI(); render(); return;
            }
            // Fallback to single bubble/narration if only 1 lobe detected
          }

          const activeItem = state.scriptLines[state.activeLineIndex];
          const isLine = activeItem && activeItem.type === 'line';
          const preset = isLine ? resolveStyleForScriptLine(activeItem) : null;
          const resolvedSt = resolveStyleWithTopLocks(preset || state.toolStyle);
          const actualMode = state.textMode === 'multibubble'
            ? (resolvedSt.mode === 'narration' ? 'narration' : 'bubble')
            : state.textMode;
          const layer = createTextLayer({
            text: isLine ? activeItem.text : 'Nuevo texto',
            mode: actualMode, seedX: pt.x, seedY: pt.y,
            ocrBox: null, lineIndex: isLine ? state.activeLineIndex : null,
            styleOverride: resolvedSt
          });
          advanceToNextDialogueLine();
          pushHistory(actualMode === 'bubble' ? 'Pegar en globo' : 'Pegar flotante');
          if (layer.mode === 'bubble' && layer.geometry && layer.geometry.isFallback) showToast('Globo abierto: contorno elíptico aplicado.', 'warn');
          syncAllUI(); render();
        } else {
          setSingleSelectedLayer(null); syncAllUI(); render();
        }
      });

      window.addEventListener('mousemove', (e) => {
        const pt = screenToImage(e.clientX, e.clientY);
        updateStatusBar(pt);
        if (state.draggingInlineSelect && state.editingLayerId && state.inlineCanvasEdit) {
          const editLayer = state.layers.find(l => l.id === state.draggingInlineSelect.layerId);
          const ta = $('inlineEditorTextarea');
          if (editLayer && ta) {
            const curIdx = hitTestInlineTextCaret(editLayer, pt.x, pt.y);
            const a = state.draggingInlineSelect.anchorIdx;
            ta.setSelectionRange(Math.min(a, curIdx), Math.max(a, curIdx));
            captureInlineTextSelection();
            render();
          }
          return;
        }
        if (state.isPanning && state.dragStart) {
          state.panX = state.dragStart.panX + (e.clientX - state.dragStart.x);
          state.panY = state.dragStart.panY + (e.clientY - state.dragStart.y);
          clampPan(); render(); return;
        }
        if (state.drawingMaskStroke) {
          const dm = state.drawingMaskStroke;
          const ox = dm.layer.offsetX || 0, oy = dm.layer.offsetY || 0;
          const lx = pt.x - ox, ly = pt.y - oy;
          const pts = dm.stroke.points;
          const last = pts[pts.length - 1];
          if (!last || Math.hypot(lx - last.x, ly - last.y) >= 1.5) {
            pts.push({ x: lx, y: ly });
          }
          state.maskHoverPt = pt;
          state.maskAltPressed = !!e.altKey;
          render();
          return;
        }
        if (state.activeTool === 'mask') {
          state.maskHoverPt = (e.target === canvas) ? pt : null;
          state.maskAltPressed = !!e.altKey;
          if (e.target === canvas) {
            canvas.style.cursor = state.spacePressed ? 'grab' : 'none';
            render();
            return;
          }
        }
        if (state.draggingWmResize) {
          const r = state.draggingWmResize;
          const dist = Math.max(12, Math.hypot(pt.x - r.cx, pt.y - r.cy));
          const ratio = clamp(dist / r.startDist, 0.2, 4.5);
          const maxWmDim = Math.max(state.imgWidth * 3, state.imgHeight * 3, 2400);
          const nextW = clamp(Math.round(r.origW * ratio), 24, maxWmDim);
          const nextH = clamp(Math.round(r.origH * ratio), 24, maxWmDim);
          r.layer.x = Math.round(r.origX - (nextW - r.origW) / 2);
          r.layer.y = Math.round(r.origY - (nextH - r.origH) / 2);
          r.layer.w = nextW; r.layer.h = nextH;
          r.layer.wmScale = Math.round(clamp(r.origScale * ratio, 5, 300));
          $('rngSelWmScale').value = clamp(r.layer.wmScale, 10, 200);
          $('lblSelWmScale').textContent = `${r.layer.wmScale}%`;
          syncToolbarUI();
          render(); return;
        }
        if (state.draggingTextResize) {
          const r = state.draggingTextResize;
          const dx = pt.x - r.startPt.x, dy = pt.y - r.startPt.y;
          if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) r.moved = true;
          const cos = Math.cos(r.rot), sin = Math.sin(r.rot);
          const dlx = dx * cos + dy * sin;
          const dly = -dx * sin + dy * cos;
          const ob = r.origBox;
          const hName = r.handle;
          let newW = ob.w, newH = ob.h;
          if (hName.includes('e')) newW = Math.max(28, Math.round(ob.w + dlx));
          if (hName.includes('w')) newW = Math.max(28, Math.round(ob.w - dlx));
          if (hName.includes('s')) newH = Math.max(16, Math.round(ob.h + dly));
          if (hName.includes('n')) newH = Math.max(16, Math.round(ob.h - dly));

          const shiftLX = hName.includes('e') ? (newW - ob.w) / 2 : (hName.includes('w') ? -(newW - ob.w) / 2 : 0);
          const shiftLY = hName.includes('s') ? (newH - ob.h) / 2 : (hName.includes('n') ? -(newH - ob.h) / 2 : 0);
          const shiftWX = shiftLX * cos - shiftLY * sin;
          const shiftWY = shiftLX * sin + shiftLY * cos;
          const newCx = ob.x + ob.w / 2 + shiftWX;
          const newCy = ob.y + ob.h / 2 + shiftWY;
          const nextBox = { x: newCx - newW / 2, y: newCy - newH / 2, w: newW, h: newH };

          if (r.layer.mode === 'narration') {
            r.layer.x = nextBox.x; r.layer.y = nextBox.y; r.layer.w = nextBox.w; r.layer.h = nextBox.h;
            r.layer.seedX = newCx; r.layer.seedY = newCy;
          } else if (r.layer.mode === 'floating') {
            r.layer.ocrBox = nextBox;
            r.layer.seedX = newCx; r.layer.seedY = newCy;
          } else if (r.layer.mode === 'bubble') {
            r.layer.manualWidth = newW;
            if (hName.includes('n') || hName.includes('s')) r.layer.manualHeight = newH;
            r.layer.offsetX = r.origOffsetX + shiftWX;
            r.layer.offsetY = r.origOffsetY + shiftWY;
            $('inpOffsetX').value = Math.round(r.layer.offsetX);
            $('inpOffsetY').value = Math.round(r.layer.offsetY);
          }
          if ($('inpLayerBoxW')) $('inpLayerBoxW').value = Math.round(newW);
          computeLayerLayout(r.layer, false);
          render();
          return;
        }
        if (state.draggingQuadCorner) {
          const { layer, cornerIdx } = state.draggingQuadCorner;
          layer.quad[cornerIdx].x = pt.x - (layer.offsetX || 0); layer.quad[cornerIdx].y = pt.y - (layer.offsetY || 0);
          computeLayerLayout(layer, false); render(); return;
        }
        if (state.draggingRotation) {
          const r = state.draggingRotation;
          let deg = r.origRot + ((Math.atan2(pt.y - r.cy, pt.x - r.cx) - r.startAngle) * 180 / Math.PI);
          if (e.shiftKey) deg = Math.round(deg / 15) * 15;
          while (deg > 180) deg -= 360; while (deg < -180) deg += 360;
          r.layer.transform.rotation = Math.round(deg);
          $('rngRotation').value = r.layer.transform.rotation; if ($('inpRotation') && document.activeElement !== $('inpRotation')) $('inpRotation').value = r.layer.transform.rotation;
          render(); return;
        }
        if (state.draggingLayer) {
          const dx = pt.x - state.draggingLayer.startX, dy = pt.y - state.draggingLayer.startY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            state.draggingLayer.moved = true;
            if (state.draggingLayer.altClonePending) {
              state.draggingLayer.altClonePending = false;
              const dup = cloneLayerForDuplicate(state.draggingLayer.layer, 0, 0);
              if (dup) {
                state.draggingLayer.layer = dup;
                state.draggingLayer.origOffX = dup.offsetX || 0;
                state.draggingLayer.origOffY = dup.offsetY || 0;
                state.draggingLayer.cloned = true;
                syncAllUI();
              }
            }
          }
          if (!state.draggingLayer.cloned && Array.isArray(state.draggingLayer.group) && state.draggingLayer.group.length > 1) {
            let hasWmInGroup = false;
            for (const g of state.draggingLayer.group) {
              g.layer.offsetX = g.origOffX + dx;
              g.layer.offsetY = g.origOffY + dy;
              if (isWatermarkLayer(g.layer)) hasWmInGroup = true;
            }
            if (hasWmInGroup) syncToolbarUI();
          } else {
            const dl = state.draggingLayer.layer;
            dl.offsetX = state.draggingLayer.origOffX + dx;
            dl.offsetY = state.draggingLayer.origOffY + dy;
            if (isWatermarkLayer(dl)) {
              syncToolbarUI();
            }
          }
          $('inpOffsetX').value = Math.round(state.draggingLayer.layer.offsetX); $('inpOffsetY').value = Math.round(state.draggingLayer.layer.offsetY);
          render(); return;
        }
        if (state.draggingBoxDraft) {
          const d = state.draggingBoxDraft; d.x = Math.min(d.startX, pt.x); d.y = Math.min(d.startY, pt.y);
          d.w = Math.abs(pt.x - d.startX); d.h = Math.abs(pt.y - d.startY); render();
          return;
        }
        // Hover cursor feedback over selection handles & active inline text
        if (e.target === canvas && !state.spacePressed && !state.panTool && state.activeTool !== 'zoom') {
          if (state.editingLayerId && state.inlineCanvasEdit) {
            const editLayer = state.layers.find(l => l.id === state.editingLayerId);
            if (editLayer && isPointInsideEditingLayer(editLayer, pt.x, pt.y)) {
              canvas.style.cursor = 'text';
              return;
            }
          }
          const trHit = hitTestTextResizeHandle(pt.x, pt.y);
          if (trHit) {
            canvas.style.cursor = getResizeCursorForHandle(trHit.handle, (trHit.layer.transform && trHit.layer.transform.rotation) || 0);
          } else if (hitTestQuadCorner(pt.x, pt.y)) {
            canvas.style.cursor = 'move';
          } else if (hitTestWatermarkCorner(pt.x, pt.y)) {
            const wh = hitTestWatermarkCorner(pt.x, pt.y);
            canvas.style.cursor = getResizeCursorForHandle(wh.corner, (wh.layer.transform && wh.layer.transform.rotation) || 0);
          } else if (hitTestRotationHandle(pt.x, pt.y)) {
            canvas.style.cursor = 'grab';
          } else if (e.altKey && hitTestLayer(pt.x, pt.y)) {
            canvas.style.cursor = 'copy';
          } else {
            updateCanvasCursorForTool();
          }
        }
      });

      window.addEventListener('mouseup', () => {
        if (state.draggingInlineSelect) {
          state.draggingInlineSelect = null;
          const ta = $('inlineEditorTextarea');
          if (ta && state.editingLayerId) ta.focus({ preventScroll: true });
          captureInlineTextSelection();
          resetCaretBlink();
          render();
          return;
        }
        if (state.drawingMaskStroke) {
          const dm = state.drawingMaskStroke;
          state.drawingMaskStroke = null;
          pushHistory(dm.stroke.mode === 'restore' ? 'Restaurar máscara de texto' : 'Borrar parte de texto (máscara)');
          syncToolbarUI();
          render();
          return;
        }
        if (state.isPanning) { state.isPanning = false; state.dragStart = null; updateCanvasCursorForTool(); return; }
        if (state.draggingWmResize) { commitWatermarkPosition(state.draggingWmResize.layer); state.draggingWmResize = null; pushHistory('Redimensionar marca'); syncAllUI(); render(); return; }
        if (state.draggingTextResize) { const moved = state.draggingTextResize.moved; state.draggingTextResize = null; if (moved) pushHistory('Ajustar ancho de texto'); syncAllUI(); render(); return; }
        if (state.draggingQuadCorner) { state.draggingQuadCorner = null; pushHistory('Ajustar perspectiva 4 pts'); syncAllUI(); return; }
        if (state.draggingRotation) { state.draggingRotation = null; pushHistory('Rotar texto'); syncAllUI(); return; }
        if (state.draggingLayer) {
          const dragInfo = state.draggingLayer;
          const wasCloned = dragInfo.cloned;
          const wasMoved = dragInfo.moved;
          let wasWm = isWatermarkLayer(dragInfo.layer);
          if (!wasCloned && Array.isArray(dragInfo.group) && dragInfo.group.length > 1) {
            for (const g of dragInfo.group) {
              if (isWatermarkLayer(g.layer)) { commitWatermarkPosition(g.layer); wasWm = true; }
            }
          } else if (wasWm) {
            commitWatermarkPosition(dragInfo.layer);
          }
          state.draggingLayer = null;
          if (wasCloned) { pushHistory('Duplicar capa (Alt+arrastrar)'); syncAllUI(); render(); }
          else if (wasMoved) { pushHistory('Mover capa'); if (wasWm) { syncToolbarUI(); render(); } }
          else if (wasWm) { syncToolbarUI(); render(); }
          return;
        }
        if (state.draggingBoxDraft) {
          const d = state.draggingBoxDraft; state.draggingBoxDraft = null;
          const isClick = (d.w < 30 || d.h < 24);
          let box;
          if (isClick) {
            const det = detectNarrationBox(d.startX, d.startY, state.toolStyle.margin, state.tolerance, null);
            box = det || { x: d.startX - 120, y: d.startY - 48, w: 240, h: 96 };
          } else {
            box = { x: d.x, y: d.y, w: d.w, h: d.h };
          }
          if (!state.pasteMode) {
            const layer = createTextLayer({ text: 'Lorem Ipsum', mode: 'narration', seedX: box.x + box.w / 2, seedY: box.y + box.h / 2, ocrBox: box, lineIndex: null, styleOverride: resolveStyleWithTopLocks(state.toolStyle) });
            if (!isClick) { layer.manualBox = true; layer.x = box.x; layer.y = box.y; layer.w = box.w; layer.h = box.h; computeLayerLayout(layer, false); }
            syncAllUI(); render();
            setTimeout(() => openInlineEditor(layer, { selectAll: true, isNewFreeType: true }), 0);
          } else {
            const activeItem = state.scriptLines[state.activeLineIndex];
            const isLine = activeItem && activeItem.type === 'line';
            const layer = createTextLayer({ text: isLine ? activeItem.text : 'Narración', mode: 'narration', seedX: box.x + box.w / 2, seedY: box.y + box.h / 2, ocrBox: box, lineIndex: isLine ? state.activeLineIndex : null });
            if (!isClick) { layer.manualBox = true; layer.x = box.x; layer.y = box.y; layer.w = box.w; layer.h = box.h; computeLayerLayout(layer, false); }
            if (typeof typerConfig === 'undefined' || typerConfig.autoAdvance) advanceToNextDialogueLine();
            pushHistory('Crear caja narración'); syncAllUI(); render();
          }
        }
      });

      canvas.addEventListener('mouseleave', () => {
        if (state.maskHoverPt) {
          state.maskHoverPt = null;
          if (state.activeTool === 'mask') render();
        }
      });

      canvas.addEventListener('contextmenu', (e) => {
        if (state.activeTool === 'zoom') {
          e.preventDefault();
          const rect = canvas.getBoundingClientRect();
          zoomCentered(1 / 1.25, e.clientX - rect.left, e.clientY - rect.top);
        }
      });

      canvas.addEventListener('dblclick', (e) => {
        if (typeof typerConfig !== 'undefined' && !typerConfig.doubleClickEdit) return;
        const pt = screenToImage(e.clientX, e.clientY);
        if (state.editingLayerId && state.inlineCanvasEdit) {
          const editLayer = state.layers.find(l => l.id === state.editingLayerId);
          if (editLayer && isPointInsideEditingLayer(editLayer, pt.x, pt.y)) return;
        }
        const hit = hitTestLayer(pt.x, pt.y);
        if (hit && !isWatermarkLayer(hit)) {
          setSingleSelectedLayer(hit.id); syncAllUI(); render();
          if (hit.locked) { showToast('Capa bloqueada: desbloquéala en Capas para editar el texto.', 'info'); return; }
          openInlineEditor(hit, { clickPt: pt });
        }
        else if (hit && isWatermarkLayer(hit)) { setRightTab('studio', true); }
      });

      // Wheel: Vertical/Horizontal Scroll by default; Ctrl/Cmd + Wheel (or pinch) for Zoom!
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const unitScale = e.deltaMode === 1 ? 32 : (e.deltaMode === 2 ? stage.clientHeight * 0.85 : 1);
        const dx = e.deltaX * unitScale;
        const dy = e.deltaY * unitScale;

        if (e.ctrlKey || e.metaKey) {
          const rect = canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
          const factor = dy < 0 ? 1.12 : 0.89;
          const nextZoom = clamp(state.zoom * factor, 0.12, 4.5);
          const ratio = nextZoom / state.zoom;
          state.panX = sx - (sx - state.panX) * ratio;
          state.panY = sy - (sy - state.panY) * ratio;
          state.zoom = nextZoom;
        } else if (e.shiftKey) {
          state.panX -= (dy || dx);
        } else {
          state.panY -= dy;
          state.panX -= dx;
        }
        clampPan();
        updateStatusBar();
        render();
      }, { passive: false });

      // Touch gestures on canvas: 1-finger tap/drag/paste, 2-finger pinch-to-zoom & pan, reliable double-tap editing
      (function wireCanvasTouchGestures() {
        const ts = {
          mode: 'idle',
          suppressUntilZero: false,
          startX: 0, startY: 0,
          lastX: 0, lastY: 0,
          moved: false,
          lastTapTime: 0, lastTapX: 0, lastTapY: 0,
          pinchStartDist: 1, pinchStartZoom: 1,
          pinchLastMidX: 0, pinchLastMidY: 0
        };

        function cancelActiveOneFingerInteractions() {
          if (state.draggingLayer) {
            if (!state.draggingLayer.moved) {
              state.draggingLayer.layer.offsetX = state.draggingLayer.origOffX;
              state.draggingLayer.layer.offsetY = state.draggingLayer.origOffY;
            }
            state.draggingLayer = null;
          }
          state.isPanning = false;
          state.dragStart = null;
          state.draggingBoxDraft = null;
          state.draggingQuadCorner = null;
          state.draggingRotation = null;
          state.draggingWmResize = null;
          state.draggingTextResize = null;
        }

        function fireSyntheticMouse(target, type, clientX, clientY, buttons) {
          const ev = new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX,
            clientY,
            button: 0,
            buttons
          });
          target.dispatchEvent(ev);
        }

        canvas.addEventListener('touchstart', (e) => {
          if (e.touches.length === 0) return;
          e.preventDefault();
          if (typeof closeAllMenus === 'function') closeAllMenus();

          if (e.touches.length >= 2) {
            cancelActiveOneFingerInteractions();
            const t1 = e.touches[0], t2 = e.touches[1];
            ts.mode = 'pinch';
            ts.suppressUntilZero = true;
            ts.lastTapTime = 0;
            ts.pinchStartDist = Math.max(8, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
            ts.pinchStartZoom = state.zoom;
            ts.pinchLastMidX = (t1.clientX + t2.clientX) / 2;
            ts.pinchLastMidY = (t1.clientY + t2.clientY) / 2;
            render();
            return;
          }

          if (ts.suppressUntilZero) return;

          const t = e.touches[0];
          ts.mode = 'single';
          ts.startX = t.clientX; ts.startY = t.clientY;
          ts.lastX = t.clientX; ts.lastY = t.clientY;
          ts.moved = false;

          // If editing text inline, tap inside moves caret; tap outside commits & closes cleanly
          if (state.editingLayerId) {
            const editLayer = state.layers.find(l => l.id === state.editingLayerId);
            const pt = screenToImage(t.clientX, t.clientY);
            if (editLayer && state.inlineCanvasEdit && isPointInsideEditingLayer(editLayer, pt.x, pt.y)) {
              const ta = $('inlineEditorTextarea');
              const idx = hitTestInlineTextCaret(editLayer, pt.x, pt.y);
              ta.setSelectionRange(idx, idx);
              state.inlineCaretAnchor = idx;
              ta.focus({ preventScroll: true });
              captureInlineTextSelection();
              resetCaretBlink();
              render();
              ts.suppressUntilZero = true;
              return;
            }
            closeInlineEditor(true);
            ts.suppressUntilZero = true;
            return;
          }

          // Reliable double-tap to edit text inline (or open Watermark Studio for WM layers)
          const now = Date.now();
          if (now - ts.lastTapTime < 340 && Math.hypot(t.clientX - ts.lastTapX, t.clientY - ts.lastTapY) < 32) {
            const pt = screenToImage(t.clientX, t.clientY);
            const hit = hitTestLayer(pt.x, pt.y);
            if (hit) {
              ts.lastTapTime = 0;
              ts.suppressUntilZero = true;
              if (!isWatermarkLayer(hit)) {
                if (typeof typerConfig === 'undefined' || typerConfig.doubleClickEdit) {
                  setSingleSelectedLayer(hit.id);
                  syncAllUI(); render();
                  openInlineEditor(hit);
                }
              } else {
                setSingleSelectedLayer(hit.id);
                syncAllUI(); render();
                setRightTab('studio', true);
              }
              return;
            }
          }

          fireSyntheticMouse(canvas, 'mousedown', t.clientX, t.clientY, 1);
        }, { passive: false });

        canvas.addEventListener('touchmove', (e) => {
          if (e.touches.length === 0) return;
          e.preventDefault();

          if (e.touches.length >= 2) {
            const t1 = e.touches[0], t2 = e.touches[1];
            const midX = (t1.clientX + t2.clientX) / 2;
            const midY = (t1.clientY + t2.clientY) / 2;
            const dist = Math.max(8, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));

            if (ts.mode !== 'pinch') {
              cancelActiveOneFingerInteractions();
              ts.mode = 'pinch';
              ts.suppressUntilZero = true;
              ts.pinchStartDist = dist;
              ts.pinchStartZoom = state.zoom;
              ts.pinchLastMidX = midX;
              ts.pinchLastMidY = midY;
              return;
            }

            const rect = canvas.getBoundingClientRect();
            const sx = midX - rect.left;
            const sy = midY - rect.top;

            // 2-finger pan
            state.panX += (midX - ts.pinchLastMidX);
            state.panY += (midY - ts.pinchLastMidY);

            // 2-finger pinch zoom anchored at live midpoint
            const nextZoom = clamp(ts.pinchStartZoom * (dist / ts.pinchStartDist), 0.12, 4.5);
            const ratio = nextZoom / state.zoom;
            state.panX = sx - (sx - state.panX) * ratio;
            state.panY = sy - (sy - state.panY) * ratio;
            state.zoom = nextZoom;

            ts.pinchLastMidX = midX;
            ts.pinchLastMidY = midY;
            clampPan();
            updateStatusBar();
            render();
            return;
          }

          if (ts.mode === 'single' && !ts.suppressUntilZero && e.touches.length === 1) {
            const t = e.touches[0];
            ts.lastX = t.clientX; ts.lastY = t.clientY;
            if (Math.hypot(t.clientX - ts.startX, t.clientY - ts.startY) > 10) ts.moved = true;
            fireSyntheticMouse(window, 'mousemove', t.clientX, t.clientY, 1);
          }
        }, { passive: false });

        function endTouch(e) {
          if (ts.mode === 'single' && !ts.suppressUntilZero && e.touches.length === 0) {
            fireSyntheticMouse(window, 'mouseup', ts.lastX, ts.lastY, 0);
            if (!ts.moved) {
              ts.lastTapTime = Date.now();
              ts.lastTapX = ts.lastX;
              ts.lastTapY = ts.lastY;
            }
          }
          if (e.touches.length === 0) {
            ts.mode = 'idle';
            ts.suppressUntilZero = false;
          }
        }
        canvas.addEventListener('touchend', endTouch, { passive: true });
        canvas.addEventListener('touchcancel', (e) => {
          cancelActiveOneFingerInteractions();
          endTouch(e);
          render();
        }, { passive: true });

        // Keep canvas sized cleanly when mobile on-screen keyboard appears/hides
        if (window.visualViewport) {
          let vvTimer = null;
          window.visualViewport.addEventListener('resize', () => {
            clearTimeout(vvTimer);
            vvTimer = setTimeout(() => { resizeCanvas(); }, 80);
          });
        }
      })();

      // Wire Interactive Stage Scrollbars (drag thumb or click track!)
      (function wireStageScrollbars() {
        const trackV = $('stageScrollV'), thumbV = $('stageThumbV');
        const trackH = $('stageScrollH'), thumbH = $('stageThumbH');
        let dragAxis = null, startPos = 0, startPan = 0;

        thumbV.addEventListener('mousedown', (e) => {
          e.stopPropagation(); e.preventDefault();
          dragAxis = 'v'; startPos = e.clientY; startPan = state.panY;
          thumbV.classList.add('dragging');
        });
        thumbH.addEventListener('mousedown', (e) => {
          e.stopPropagation(); e.preventDefault();
          dragAxis = 'h'; startPos = e.clientX; startPan = state.panX;
          thumbH.classList.add('dragging');
        });
        trackV.addEventListener('mousedown', (e) => {
          if (e.target === thumbV) return;
          const r = trackV.getBoundingClientRect();
          const b = getPanBounds();
          const progress = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
          state.panY = b.maxY - progress * (b.maxY - b.minY);
          clampPan(); render();
        });
        trackH.addEventListener('mousedown', (e) => {
          if (e.target === thumbH) return;
          const r = trackH.getBoundingClientRect();
          const b = getPanBounds();
          const progress = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
          state.panX = b.maxX - progress * (b.maxX - b.minX);
          clampPan(); render();
        });
        window.addEventListener('mousemove', (e) => {
          if (!dragAxis) return;
          const b = getPanBounds();
          if (dragAxis === 'v') {
            const avail = Math.max(1, trackV.clientHeight - thumbV.clientHeight);
            const deltaRatio = (e.clientY - startPos) / avail;
            state.panY = startPan - deltaRatio * (b.maxY - b.minY);
          } else {
            const avail = Math.max(1, trackH.clientWidth - thumbH.clientWidth);
            const deltaRatio = (e.clientX - startPos) / avail;
            state.panX = startPan - deltaRatio * (b.maxX - b.minX);
          }
          clampPan(); render();
        });
        window.addEventListener('mouseup', () => {
          if (!dragAxis) return;
          dragAxis = null;
          thumbV.classList.remove('dragging');
          thumbH.classList.remove('dragging');
        });
      })();

      // ============================================================
      // MUTATION HELPERS & EVENT LISTENERS
      // ============================================================
      function hasActivePartialTextSelection(layer) {
        if (!layer || state.editingLayerId !== layer.id || !state.textSelection) return false;
        const ts = state.textSelection;
        if (ts.layerId !== layer.id) return false;
        const len = (layer.text || '').length;
        return ts.end > ts.start && !(ts.start === 0 && ts.end >= len);
      }

      function updateStyleProp(prop, value, needsRedetect = false, historyLabel = null) {
        const cleanVal = prop === 'align' ? normalizeAlign(value) : value;
        const sel = getSelectedTextLayer();

        // If user highlighted a subset of letters/words inside the inline editor, apply ONLY to that selection!
        if (sel && RICH_SPAN_PROPS.has(prop) && hasActivePartialTextSelection(sel)) {
          const ta = $('inlineEditorTextarea');
          if (ta && ta.value.trim() && ta.value !== sel.text) {
            sel.text = ta.value;
          }
          applyRichSpanProp(sel, state.textSelection.start, state.textSelection.end, prop, cleanVal);
          state.inlineLivePreview = true;
          if (ta && !state.inlineCanvasEdit) ta.style.opacity = '0.18';
          computeLayerLayout(sel, false);
          if (historyLabel) pushHistory(historyLabel + ' (selección)');
          else scheduleSessionAutoSave(1200);
          syncToolbarUI(); renderLayersUI(); render();
          return;
        }

        if (sel) {
          // Editing an existing selected layer must ONLY change that layer, never hijack folder styles or future OCR placements!
          if (RICH_SPAN_PROPS.has(prop)) clearRichSpanProp(sel, prop);
          sel.style[prop] = cleanVal;
          computeLayerLayout(sel, needsRedetect);
          if (historyLabel) pushHistory(historyLabel); else scheduleSessionAutoSave(1600);
        } else {
          // No layer selected: update free-tool default only (and only lock AA if toggled with no layer selected)
          state.toolStyle[prop] = cleanVal;
          if (prop === 'uppercase') state.lockedTopProps.uppercase = !!cleanVal;
        }
        syncToolbarUI(); renderLayersUI(); render();
      }
      function updateFxProp(prop, value, historyLabel = null) {
        state.toolStyle.fx[prop] = value;
        const sel = getSelectedTextLayer();
        if (sel) {
          if (!sel.style.fx) sel.style.fx = makeDefaultFx();
          sel.style.fx[prop] = value; rebuildLayerRenderCache(sel);
          if (historyLabel) pushHistory(historyLabel); else scheduleSessionAutoSave(1600);
        }
        syncToolbarUI(); renderLayersUI(); render();
      }
      function updateWarpProp(prop, value, historyLabel = null) {
        state.toolStyle.warp[prop] = value;
        const sel = getSelectedTextLayer();
        if (sel) {
          if (!sel.style.warp) sel.style.warp = makeDefaultWarp();
          sel.style.warp[prop] = value; rebuildLayerRenderCache(sel);
          if (historyLabel) pushHistory(historyLabel); else scheduleSessionAutoSave(1600);
        }
        syncToolbarUI(); renderLayersUI(); render();
      }
      function updateTransformProp(prop, value, historyLabel = null) {
        const sel = getSelectedLayer(); if (!sel) return;
        if (!sel.transform) sel.transform = makeDefaultTransform();
        sel.transform[prop] = value;
        if (historyLabel) pushHistory(historyLabel); else scheduleSessionAutoSave(1600);
        syncToolbarUI(); render();
      }

      // Wire Dockable / Floating / Collapsible Panels
      setupDockablePanel('sidebarLeft', 'headerLeft', 'btnFloatLeft', 'resizerLeft', 'left');
      setupDockablePanel('sidebarRight', 'headerRight', 'btnFloatRight', 'resizerRight', 'right');

      // FX Swatches & Popover
      const swatchesWrap = $('fxGradSwatches');
      FX_GRAD_PRESETS.forEach(pr => {
        const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'fx-swatch'; sw.title = pr.name;
        sw.style.background = `linear-gradient(${pr.angle}deg, ${pr.c1}, ${pr.c2})`;
        sw.addEventListener('click', () => {
          const target = getEditableStyleTarget();
          target.fx.gradEnabled = true; target.fx.gradColor1 = pr.c1; target.fx.gradColor2 = pr.c2; target.fx.gradAngle = pr.angle;
          state.toolStyle.fx = { ...target.fx };
          const sel = getSelectedLayer(); if (sel) { rebuildLayerRenderCache(sel); pushHistory(`Degradado ${pr.name}`); }
          syncToolbarUI(); renderLayersUI(); render();
        });
        swatchesWrap.appendChild(sw);
      });

      $('btnFxPopover').addEventListener('click', (e) => { e.stopPropagation(); $('fxPopover').classList.toggle('open'); syncToolbarUI(); });
      function renderFxPatternsUI() {
        const grid = $('fxPatternGrid');
        if (!grid) return;
        grid.innerHTML = '';
        const curFx = getEditableStyleTarget().fx || makeDefaultFx();
        BUILTIN_PATTERNS.forEach(p => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pattern-card' + ((curFx.patternId || 'halftone_dots') === p.id ? ' active' : '');
          btn.dataset.pid = p.id;
          btn.title = p.name;
          const prev = document.createElement('div');
          prev.style.cssText = 'width:100%;height:22px;background-color:#f2f2f7;opacity:0.96;';
          const tile = getPatternTileCanvas({ ...curFx, patternId: p.id, patternColor: '#15151d' });
          if (p.id === 'impact_sparks' && tile && tile.toDataURL) {
            prev.style.backgroundImage = `url(${tile.toDataURL()})`;
            prev.style.backgroundSize = '72px 72px';
            prev.style.backgroundPosition = 'center';
          } else if (tile && tile.toDataURL) {
            prev.style.backgroundImage = `url(${tile.toDataURL()})`;
            if (tile._hiDpiScale) prev.style.backgroundSize = `${Math.round(tile.width * tile._hiDpiScale)}px ${Math.round(tile.height * tile._hiDpiScale)}px`;
          } else if (p.id === 'custom' && curFx.patternCustomDataUrl) {
            prev.style.cssText += `background-image:url(${curFx.patternCustomDataUrl});background-size:cover;`;
          }
          const lbl = document.createElement('span');
          lbl.style.cssText = 'font-size:8.5px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:94%;padding:1px 2px;';
          lbl.textContent = p.name;
          btn.appendChild(prev);
          btn.appendChild(lbl);
          btn.addEventListener('click', () => {
            if (p.id === 'custom' && !(getEditableStyleTarget().fx && getEditableStyleTarget().fx.patternCustomDataUrl)) {
              $('filePatternInput').click(); return;
            }
            updateFxProp('patternEnabled', true);
            updateFxProp('patternId', p.id, `Motivo ${p.name}`);
            renderFxPatternsUI();
          });
          grid.appendChild(btn);
        });
      }

      function applyFxAslPreset(preset) {
        const fxCopy = makeDefaultFx(preset.fx || {});
        state.toolStyle.fx = makeDefaultFx(fxCopy);
        if (preset.color) state.toolStyle.color = preset.color;
        if (preset.strokeEnabled !== undefined) {
          state.toolStyle.strokeEnabled = !!preset.strokeEnabled;
          state.toolStyle.strokeColor = preset.strokeColor || '#ffffff';
          state.toolStyle.strokeWidth = Number(preset.strokeWidth ?? 4);
        }
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style.fx = makeDefaultFx(fxCopy);
          if (preset.color) sel.style.color = preset.color;
          if (preset.strokeEnabled !== undefined) {
            sel.style.strokeEnabled = !!preset.strokeEnabled;
            sel.style.strokeColor = preset.strokeColor || '#ffffff';
            sel.style.strokeWidth = Number(preset.strokeWidth ?? 4);
          }
          rebuildLayerRenderCache(sel);
          pushHistory(`Efecto .ASL "${preset.name}"`);
        }
        syncToolbarUI(); renderLayersUI(); render();
        showToast(`Efecto «${preset.name}» aplicado.`, 'success');
      }

      function renderFxAslGrid() {
        const grid = $('fxAslGrid');
        if (!grid) return;
        grid.innerHTML = '';
        state.fxAslPresets.forEach(pr => {
          const card = document.createElement('div');
          card.className = 'asl-fx-card';
          card.title = `Aplicar efecto .ASL: ${pr.name}`;
          const f = pr.fx || makeDefaultFx();
          const bgGrad = f.gradEnabled
            ? `linear-gradient(${f.gradAngle || 90}deg, ${f.gradColor1}, ${f.gradColor2})`
            : (pr.color || '#ffffff');
          const txtStyle = f.gradEnabled
            ? `background:${bgGrad};-webkit-background-clip:text;-webkit-text-fill-color:transparent;`
            : `color:${pr.color || '#ffffff'};`;
          const shadowCss = f.glowEnabled
            ? `filter:drop-shadow(0 0 4px ${f.glowColor});`
            : (f.shadowEnabled ? `filter:drop-shadow(2px 2px 2px ${f.shadowColor});` : '');
          const strokeCss = pr.strokeEnabled ? `-webkit-text-stroke:1px ${pr.strokeColor || '#000'};` : '';
          card.innerHTML = `
            <button type="button" class="asl-fx-del" title="Eliminar preset">×</button>
            <div class="asl-fx-preview"><span style="${txtStyle}${strokeCss}${shadowCss}">Aa</span></div>
            <div class="asl-fx-name">${escapeHtml(pr.name)}</div>
          `;
          card.addEventListener('click', (e) => {
            if (e.target.closest('.asl-fx-del')) {
              e.stopPropagation();
              state.fxAslPresets = state.fxAslPresets.filter(x => x.id !== pr.id);
              saveFxAslToStorage(); renderFxAslGrid();
              return;
            }
            applyFxAslPreset(pr);
          });
          grid.appendChild(card);
        });
      }

      document.querySelectorAll('.fx-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          state.fxTab = tab.dataset.fxtab;
          document.querySelectorAll('.fx-tab').forEach(t => t.classList.toggle('active', t === tab));
          $('fxPaneGradient').style.display = state.fxTab === 'gradient' ? 'flex' : 'none';
          $('fxPaneStroke').style.display = state.fxTab === 'stroke' ? 'flex' : 'none';
          $('fxPanePattern').style.display = state.fxTab === 'pattern' ? 'flex' : 'none';
          $('fxPaneShadow').style.display = state.fxTab === 'shadow' ? 'flex' : 'none';
          $('fxPaneGlow').style.display = state.fxTab === 'glow' ? 'flex' : 'none';
          $('fxPaneMotion').style.display = state.fxTab === 'motion' ? 'flex' : 'none';
          $('fxPaneAsl').style.display = state.fxTab === 'asl' ? 'flex' : 'none';
          if (state.fxTab === 'pattern') renderFxPatternsUI();
          if (state.fxTab === 'asl') renderFxAslGrid();
        });
      });

      $('btnFxPatternToggle').addEventListener('click', () => { updateFxProp('patternEnabled', !getEditableStyleTarget().fx.patternEnabled, 'Motivo'); renderFxPatternsUI(); });
      $('inpPatternColor').addEventListener('input', (e) => { updateFxProp('patternColor', e.target.value); renderFxPatternsUI(); });
      $('selPatternBlend').addEventListener('change', (e) => updateFxProp('patternBlend', e.target.value, 'Modo fusión motivo'));
      function updatePatternPosPadPreview() {
        const bg = $('patternPosPadBg');
        if (!bg) return;
        const fx = getEditableStyleTarget().fx || makeDefaultFx();
        const tile = getPatternTileCanvas(fx);
        let url = '';
        if (fx.patternId === 'custom' && fx.patternCustomDataUrl) url = fx.patternCustomDataUrl;
        else if (fx.patternId === 'impact_sparks') url = (tile && tile.toDataURL) ? tile.toDataURL() : BUILTIN_IMPACT_SPARKS_DATAURL;
        else if (tile && tile.toDataURL) url = tile.toDataURL();
        bg.style.backgroundImage = url ? `url(${url})` : 'none';
        const tw = (tile && (tile.naturalWidth || tile.width)) || 128;
        const baseScale = (tile && tile._hiDpiScale) ? tile._hiDpiScale : (tw >= 900 ? 0.45 : (tw >= 500 ? 0.65 : 1));
        const sc = clamp((Number(fx.patternScale) || 100) / 100, 0.08, 4) * baseScale;
        const tilePx = Math.max(12, Math.round(tw * sc * 0.5));
        const ox = Math.round((Number(fx.patternOffsetX) || 0) * 0.5);
        const oy = Math.round((Number(fx.patternOffsetY) || 0) * 0.5);
        bg.style.backgroundSize = `${tilePx}px ${tilePx}px`;
        bg.style.backgroundPosition = `calc(50% + ${ox}px) calc(50% + ${oy}px)`;
        bg.style.opacity = String(clamp((Number(fx.patternOpacity) || 70) / 100, 0.1, 1));
      }

      // Interactive drag-to-position pad (works with mouse, touch & stylus!)
      (function wirePatternPosPad() {
        const pad = $('patternPosPad');
        if (!pad) return;
        let drag = null;
        pad.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const fx = getEditableStyleTarget().fx || makeDefaultFx();
          if (!fx.patternEnabled) updateFxProp('patternEnabled', true);
          drag = { sx: e.clientX, sy: e.clientY, ox: Number(fx.patternOffsetX) || 0, oy: Number(fx.patternOffsetY) || 0 };
          pad.setPointerCapture(e.pointerId);
        });
        pad.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const nx = clamp(Math.round(drag.ox + (e.clientX - drag.sx) * 1.8), -600, 600);
          const ny = clamp(Math.round(drag.oy + (e.clientY - drag.sy) * 1.8), -600, 600);
          const target = getEditableStyleTarget();
          if (!target.fx) target.fx = makeDefaultFx();
          target.fx.patternOffsetX = nx;
          target.fx.patternOffsetY = ny;
          const sel = getSelectedTextLayer();
          if (sel) { sel.style.fx.patternOffsetX = nx; sel.style.fx.patternOffsetY = ny; rebuildLayerRenderCache(sel); }
          else { state.toolStyle.fx.patternOffsetX = nx; state.toolStyle.fx.patternOffsetY = ny; }
          $('rngPatternOffX').value = clamp(nx, -400, 400);
          $('rngPatternOffY').value = clamp(ny, -400, 400);
          $('inpPatternOffX').value = nx;
          $('inpPatternOffY').value = ny;
          if ($('lblPatternPosCoords')) $('lblPatternPosCoords').textContent = `${nx}, ${ny}`;
          updatePatternPosPadPreview();
          render();
        });
        const endDrag = () => {
          if (!drag) return;
          drag = null;
          if (getSelectedTextLayer()) pushHistory('Ubicar motivo');
        };
        pad.addEventListener('pointerup', endDrag);
        pad.addEventListener('pointercancel', endDrag);
      })();

      const applyPatParam = (prop, minV, maxV, val, lbl) => {
        const v = clamp(val, minV, maxV);
        if (!getEditableStyleTarget().fx.patternEnabled) updateFxProp('patternEnabled', true);
        updateFxProp(prop, v, lbl || null);
      };
      $('rngPatternOffX').addEventListener('input', (e) => applyPatParam('patternOffsetX', -600, 600, Number(e.target.value)));
      $('rngPatternOffX').addEventListener('dblclick', () => updateFxProp('patternOffsetX', 0, 'Centrar motivo X'));
      $('inpPatternOffX').addEventListener('input', (e) => {
        if (e.target.value === '' || e.target.value === '-') return;
        const n = Number(e.target.value); if (isFinite(n)) applyPatParam('patternOffsetX', -600, 600, n);
      });
      $('inpPatternOffX').addEventListener('change', (e) => applyPatParam('patternOffsetX', -600, 600, Number(e.target.value) || 0, 'Posición X motivo'));

      $('rngPatternOffY').addEventListener('input', (e) => applyPatParam('patternOffsetY', -600, 600, Number(e.target.value)));
      $('rngPatternOffY').addEventListener('dblclick', () => updateFxProp('patternOffsetY', 0, 'Centrar motivo Y'));
      $('inpPatternOffY').addEventListener('input', (e) => {
        if (e.target.value === '' || e.target.value === '-') return;
        const n = Number(e.target.value); if (isFinite(n)) applyPatParam('patternOffsetY', -600, 600, n);
      });
      $('inpPatternOffY').addEventListener('change', (e) => applyPatParam('patternOffsetY', -600, 600, Number(e.target.value) || 0, 'Posición Y motivo'));

      $('rngPatternScale').addEventListener('input', (e) => applyPatParam('patternScale', 10, 300, Number(e.target.value)));
      $('rngPatternScale').addEventListener('dblclick', () => updateFxProp('patternScale', 100, 'Restablecer escala motivo'));
      $('inpPatternScale').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value); if (isFinite(n)) applyPatParam('patternScale', 10, 300, n);
      });
      $('inpPatternScale').addEventListener('change', (e) => applyPatParam('patternScale', 10, 300, Number(e.target.value) || 100, 'Escala motivo'));

      $('rngPatternAngle').addEventListener('input', (e) => applyPatParam('patternAngle', -180, 180, Number(e.target.value)));
      $('rngPatternAngle').addEventListener('dblclick', () => updateFxProp('patternAngle', 0, 'Restablecer rotación motivo'));
      $('inpPatternAngle').addEventListener('input', (e) => {
        if (e.target.value === '' || e.target.value === '-') return;
        const n = Number(e.target.value); if (isFinite(n)) applyPatParam('patternAngle', -180, 180, n);
      });
      $('inpPatternAngle').addEventListener('change', (e) => applyPatParam('patternAngle', -180, 180, Number(e.target.value) || 0, 'Rotación motivo'));

      $('btnPatternResetPos').addEventListener('click', () => {
        const target = getEditableStyleTarget();
        if (!target.fx) target.fx = makeDefaultFx();
        target.fx.patternOffsetX = 0; target.fx.patternOffsetY = 0; target.fx.patternAngle = 0;
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style.fx.patternOffsetX = 0; sel.style.fx.patternOffsetY = 0; sel.style.fx.patternAngle = 0;
          rebuildLayerRenderCache(sel); pushHistory('Centrar motivo');
        } else {
          state.toolStyle.fx.patternOffsetX = 0; state.toolStyle.fx.patternOffsetY = 0; state.toolStyle.fx.patternAngle = 0;
        }
        syncToolbarUI(); render();
      });

      $('rngPatternOpacity').addEventListener('input', (e) => updateFxProp('patternOpacity', Number(e.target.value)));
      $('btnUploadPattern').addEventListener('click', () => $('filePatternInput').click());
      $('filePatternInput').addEventListener('change', (e) => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          updateFxProp('patternCustomDataUrl', String(r.result));
          updateFxProp('patternId', 'custom');
          updateFxProp('patternEnabled', true, 'Motivo propio');
          renderFxPatternsUI();
          showToast(`Motivo «${f.name}» aplicado.`, 'success');
        };
        r.readAsDataURL(f);
        e.target.value = '';
      });

      $('btnSaveFxAslPreset').addEventListener('click', () => {
        const inp = $('inpFxAslName');
        const rawName = inp ? inp.value.trim() : '';
        const name = rawName || `Efecto ${state.fxAslPresets.length + 1}`;
        const cur = getEditableStyleTarget();
        state.fxAslPresets.unshift({
          id: uid('fxasl'), name,
          color: cur.color || '#14141d',
          strokeEnabled: !!cur.strokeEnabled, strokeColor: cur.strokeColor || '#ffffff', strokeWidth: Number(cur.strokeWidth ?? 4),
          fx: makeDefaultFx(cur.fx || {})
        });
        if (inp) inp.value = '';
        saveFxAslToStorage(); renderFxAslGrid();
        showToast(`Combinación «${name}» guardada en Efectos .ASL.`, 'success');
      });
      $('inpFxAslName').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); $('btnSaveFxAslPreset').click(); }
      });

      $('btnImportFxAsl').addEventListener('click', () => $('fileFxAslImport').click());
      $('fileFxAslImport').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          if (f.name.toLowerCase().endsWith('.asl')) {
            const parsed = parseAslBinaryBestEffort(await f.arrayBuffer(), f.name);
            parsed.forEach(st => {
              state.fxAslPresets.unshift({
                id: uid('fxasl'), name: st.name,
                color: st.color || '#ffffff',
                strokeEnabled: !!st.strokeEnabled, strokeColor: st.strokeColor || '#111116', strokeWidth: Number(st.strokeWidth ?? 4),
                fx: makeDefaultFx(st.fx || {})
              });
            });
            saveFxAslToStorage(); renderFxAslGrid();
            showToast(`Se importaron ${parsed.length} estilos de capa .ASL de Photopea/Photoshop.`, 'success');
          } else {
            const arr = JSON.parse(await f.text());
            const list = Array.isArray(arr) ? arr : (arr.presets || arr.styles || []);
            list.forEach(p => {
              state.fxAslPresets.unshift({
                id: uid('fxasl'), name: p.name || 'Efecto FX',
                color: p.color || '#ffffff',
                strokeEnabled: !!p.strokeEnabled, strokeColor: p.strokeColor || '#111116', strokeWidth: Number(p.strokeWidth ?? 4),
                fx: makeDefaultFx(p.fx || {})
              });
            });
            saveFxAslToStorage(); renderFxAslGrid();
            showToast(`${list.length} combinaciones FX importadas.`, 'success');
          }
        } catch (err) { showToast('No se pudo importar .ASL: ' + (err.message || err), 'error'); }
        e.target.value = '';
      });

      $('btnExportFxAsl').addEventListener('click', async () => {
        const bytes = buildPhotopeaAslBinary(state.fxAslPresets);
        const dl = await downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), 'efectos_capa.asl');
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Biblioteca .ASL exportada (${state.fxAslPresets.length} combinaciones de efectos).`, 'success');
        }
      });

      $('btnFxGradToggle').addEventListener('click', () => updateFxProp('gradEnabled', !getEditableStyleTarget().fx.gradEnabled, 'Degradado'));

      // Stroke slot switcher (1 · Interior vs 2 · Exterior)
      const setActiveStrokeSlot = (slot) => {
        const is2 = slot === 2;
        $('btnTabStroke1').classList.toggle('active', !is2);
        $('btnTabStroke2').classList.toggle('active', is2);
        $('strokePanel1').style.display = is2 ? 'none' : 'flex';
        $('strokePanel2').style.display = is2 ? 'flex' : 'none';
      };
      $('btnTabStroke1').addEventListener('click', () => setActiveStrokeSlot(1));
      $('btnTabStroke2').addEventListener('click', () => setActiveStrokeSlot(2));
      $('pillOrderS1').addEventListener('click', () => setActiveStrokeSlot(1));
      $('pillOrderS2').addEventListener('click', () => setActiveStrokeSlot(2));

      // Stroke 1 (Interior) listeners - synced with top bar
      $('btnFxStroke1Toggle').addEventListener('click', () => {
        const cur = getEditableStyleTarget();
        updateStyleProp('strokeEnabled', !cur.strokeEnabled, false, 'Trazo 1');
      });
      const applyStroke1Width = (val, lbl) => {
        const v = clamp(val, 0, 40);
        updateStyleProp('strokeEnabled', v > 0, false);
        updateStyleProp('strokeWidth', v, false, lbl || null);
      };
      $('rngStroke1Width').addEventListener('input', (e) => applyStroke1Width(Number(e.target.value)));
      $('rngStroke1Width').addEventListener('dblclick', () => applyStroke1Width(4, 'Restablecer grosor trazo 1'));
      $('inpStroke1Width').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyStroke1Width(n);
      });
      $('inpStroke1Width').addEventListener('change', (e) => applyStroke1Width(Number(e.target.value) || 0, 'Grosor trazo 1'));
      $('btnStroke1Solid').addEventListener('click', () => {
        if (!getEditableStyleTarget().strokeEnabled) updateStyleProp('strokeEnabled', true, false);
        updateFxProp('strokeGradEnabled', false, 'Trazo 1 sólido');
      });
      $('btnStroke1Grad').addEventListener('click', () => {
        if (!getEditableStyleTarget().strokeEnabled) updateStyleProp('strokeEnabled', true, false);
        updateFxProp('strokeGradEnabled', true, 'Trazo 1 degradado');
      });
      $('inpStroke1SolidColor').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().strokeEnabled) updateStyleProp('strokeEnabled', true, false);
        updateStyleProp('strokeColor', e.target.value, false);
      });
      $('inpStroke1GradC1').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().strokeEnabled) updateStyleProp('strokeEnabled', true, false);
        updateFxProp('strokeGradColor1', e.target.value);
      });
      $('inpStroke1GradC2').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().strokeEnabled) updateStyleProp('strokeEnabled', true, false);
        updateFxProp('strokeGradColor2', e.target.value);
      });
      const applyStroke1Angle = (val, lbl) => {
        const v = clamp(val, 0, 360);
        updateFxProp('strokeGradAngle', v, lbl || null);
      };
      $('rngStroke1GradAngle').addEventListener('input', (e) => applyStroke1Angle(Number(e.target.value)));
      $('rngStroke1GradAngle').addEventListener('dblclick', () => applyStroke1Angle(90, 'Restablecer ángulo trazo 1'));
      $('inpStroke1GradAngle').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyStroke1Angle(n);
      });
      $('inpStroke1GradAngle').addEventListener('change', (e) => applyStroke1Angle(Number(e.target.value) || 90, 'Ángulo trazo 1'));
      $('btnStroke1CopyFillGrad').addEventListener('click', () => {
        const target = getEditableStyleTarget();
        const fx = target.fx || makeDefaultFx();
        fx.strokeGradEnabled = true;
        fx.strokeGradColor1 = fx.gradColor1 || '#2a0b0b';
        fx.strokeGradColor2 = fx.gradColor2 || '#dc2626';
        fx.strokeGradAngle = fx.gradAngle ?? 90;
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style.strokeEnabled = true;
          if (!sel.style.strokeWidth) sel.style.strokeWidth = 4;
          sel.style.fx = { ...fx };
          rebuildLayerRenderCache(sel);
          pushHistory('Copiar degradado a trazo 1');
        } else {
          state.toolStyle.strokeEnabled = true;
          state.toolStyle.fx = { ...fx };
        }
        syncToolbarUI(); renderLayersUI(); render();
        showToast('Degradado del relleno copiado al trazo interior.', 'success');
      });

      // Stroke 2 (Exterior) listeners
      $('btnFxStroke2Toggle').addEventListener('click', () => updateFxProp('stroke2Enabled', !getEditableStyleTarget().fx.stroke2Enabled, 'Segundo trazo'));
      const applyStroke2Param = (prop, minV, maxV, val, lbl) => {
        const v = clamp(val, minV, maxV);
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp(prop, v, lbl || null);
      };
      $('rngStroke2Width').addEventListener('input', (e) => applyStroke2Param('stroke2Width', 1, 40, Number(e.target.value)));
      $('rngStroke2Width').addEventListener('dblclick', () => updateFxProp('stroke2Width', 5, 'Restablecer grosor trazo 2'));
      $('inpStroke2Width').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyStroke2Param('stroke2Width', 1, 40, n);
      });
      $('inpStroke2Width').addEventListener('change', (e) => applyStroke2Param('stroke2Width', 1, 40, Number(e.target.value) || 5, 'Grosor trazo 2'));
      $('btnStroke2Solid').addEventListener('click', () => {
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp('stroke2GradEnabled', false, 'Trazo 2 sólido');
      });
      $('btnStroke2Grad').addEventListener('click', () => {
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp('stroke2GradEnabled', true, 'Trazo 2 degradado');
      });
      $('inpStroke2Color').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp('stroke2Color', e.target.value);
      });
      $('inpStroke2GradC1').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp('stroke2GradColor1', e.target.value);
      });
      $('inpStroke2GradC2').addEventListener('input', (e) => {
        if (!getEditableStyleTarget().fx.stroke2Enabled) updateFxProp('stroke2Enabled', true);
        updateFxProp('stroke2GradColor2', e.target.value);
      });
      $('rngStroke2GradAngle').addEventListener('input', (e) => applyStroke2Param('stroke2GradAngle', 0, 360, Number(e.target.value)));
      $('rngStroke2GradAngle').addEventListener('dblclick', () => updateFxProp('stroke2GradAngle', 90, 'Restablecer ángulo trazo 2'));
      $('inpStroke2GradAngle').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyStroke2Param('stroke2GradAngle', 0, 360, n);
      });
      $('inpStroke2GradAngle').addEventListener('change', (e) => applyStroke2Param('stroke2GradAngle', 0, 360, Number(e.target.value) || 90, 'Ángulo trazo 2'));
      $('btnStroke2CopyFillGrad').addEventListener('click', () => {
        const target = getEditableStyleTarget();
        const fx = target.fx || makeDefaultFx();
        fx.stroke2Enabled = true;
        fx.stroke2GradEnabled = true;
        fx.stroke2GradColor1 = fx.gradColor1 || '#2a0b0b';
        fx.stroke2GradColor2 = fx.gradColor2 || '#dc2626';
        fx.stroke2GradAngle = fx.gradAngle ?? 90;
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style.fx = { ...fx };
          rebuildLayerRenderCache(sel);
          pushHistory('Copiar degradado a trazo 2');
        } else {
          state.toolStyle.fx = { ...fx };
        }
        syncToolbarUI(); renderLayersUI(); render();
        showToast('Degradado del relleno copiado al trazo exterior.', 'success');
      });
      $('inpGradC1').addEventListener('input', (e) => updateFxProp('gradColor1', e.target.value));
      $('inpGradC2').addEventListener('input', (e) => updateFxProp('gradColor2', e.target.value));
      $('btnGradLinear').addEventListener('click', () => updateFxProp('gradType', 'linear'));
      $('btnGradRadial').addEventListener('click', () => updateFxProp('gradType', 'radial'));
      $('rngGradAngle').addEventListener('input', (e) => updateFxProp('gradAngle', Number(e.target.value)));
      $('btnFxShadowToggle').addEventListener('click', () => updateFxProp('shadowEnabled', !getEditableStyleTarget().fx.shadowEnabled, 'Sombra'));
      $('inpShadowColor').addEventListener('input', (e) => updateFxProp('shadowColor', e.target.value));
      $('inpShadowOpacity').addEventListener('input', (e) => updateFxProp('shadowOpacity', clamp(Number(e.target.value) || 75, 10, 100)));
      $('inpShadowX').addEventListener('input', (e) => updateFxProp('shadowX', Number(e.target.value)));
      $('inpShadowY').addEventListener('input', (e) => updateFxProp('shadowY', Number(e.target.value)));
      $('inpShadowBlur').addEventListener('input', (e) => updateFxProp('shadowBlur', Number(e.target.value)));
      $('btnFxGlowToggle').addEventListener('click', () => updateFxProp('glowEnabled', !getEditableStyleTarget().fx.glowEnabled, 'Resplandor'));
      $('inpGlowColor').addEventListener('input', (e) => updateFxProp('glowColor', e.target.value));
      $('inpGlowBlur').addEventListener('input', (e) => updateFxProp('glowBlur', Number(e.target.value)));
      $('inpGlowStrength').addEventListener('input', (e) => updateFxProp('glowStrength', Number(e.target.value)));
      $('btnFxMotionToggle').addEventListener('click', () => updateFxProp('motionEnabled', !getEditableStyleTarget().fx.motionEnabled, 'Desenfoque de movimiento'));
      $('btnMotionClassic').addEventListener('click', () => updateFxProp('motionStyle', 'classic', 'Movimiento clásico'));
      $('btnMotionTrail').addEventListener('click', () => updateFxProp('motionStyle', 'trail', 'Estela SFX'));
      document.querySelectorAll('[data-mangle]').forEach(btn => btn.addEventListener('click', () => {
        const ang = Number(btn.dataset.mangle) || 0;
        if (!getEditableStyleTarget().fx.motionEnabled) updateFxProp('motionEnabled', true);
        updateFxProp('motionAngle', ang, `Ángulo movimiento ${ang}°`);
      }));
      const applyMotionParam = (prop, minV, maxV, val, lbl) => {
        const v = clamp(val, minV, maxV);
        if (!getEditableStyleTarget().fx.motionEnabled) updateFxProp('motionEnabled', true);
        updateFxProp(prop, v, lbl || null);
      };
      $('rngMotionAngle').addEventListener('input', (e) => applyMotionParam('motionAngle', -180, 180, Number(e.target.value)));
      $('rngMotionAngle').addEventListener('dblclick', () => updateFxProp('motionAngle', 0, 'Restablecer ángulo'));
      $('inpMotionAngle').addEventListener('input', (e) => {
        if (e.target.value === '' || e.target.value === '-') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyMotionParam('motionAngle', -180, 180, n);
      });
      $('inpMotionAngle').addEventListener('change', (e) => applyMotionParam('motionAngle', -180, 180, Number(e.target.value) || 0, 'Ángulo movimiento'));
      $('rngMotionDist').addEventListener('input', (e) => applyMotionParam('motionDist', 1, 50, Number(e.target.value)));
      $('rngMotionDist').addEventListener('dblclick', () => updateFxProp('motionDist', 12, 'Restablecer distancia'));
      $('inpMotionDist').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const n = Number(e.target.value);
        if (isFinite(n)) applyMotionParam('motionDist', 1, 50, n);
      });
      $('inpMotionDist').addEventListener('change', (e) => applyMotionParam('motionDist', 1, 50, Number(e.target.value) || 12, 'Distancia movimiento'));

      // Typography
      $('selFontFamily').addEventListener('change', (e) => updateStyleProp('fontFamily', e.target.value, false, 'Fuente'));
      $('btnBold').addEventListener('click', () => {
        const sel = getSelectedTextLayer();
        const curBold = (sel && hasActivePartialTextSelection(sel))
          ? getRichStyleAtChar(sel, state.textSelection.start, sel.layout ? sel.layout.fontSize : sel.style.fontSize).bold
          : getEditableStyleTarget().bold;
        updateStyleProp('bold', !curBold, false, 'Negrita');
        if (state.editingLayerId && state.inlineCanvasEdit) $('inlineEditorTextarea').focus({ preventScroll: true });
      });
      $('btnItalic').addEventListener('click', () => {
        const sel = getSelectedTextLayer();
        const curItalic = (sel && hasActivePartialTextSelection(sel))
          ? getRichStyleAtChar(sel, state.textSelection.start, sel.layout ? sel.layout.fontSize : sel.style.fontSize).italic
          : getEditableStyleTarget().italic;
        updateStyleProp('italic', !curItalic, false, 'Cursiva');
        if (state.editingLayerId && state.inlineCanvasEdit) $('inlineEditorTextarea').focus({ preventScroll: true });
      });
      $('btnUpper').addEventListener('click', () => updateStyleProp('uppercase', !getEditableStyleTarget().uppercase, false, 'Mayúsculas'));
      $('inpFontSize').addEventListener('input', (e) => {
        if (e.target.value === '') return;
        const v = Number(e.target.value);
        if (Number.isFinite(v) && v >= 4) updateStyleProp('fontSize', clamp(v, 4, 240), false);
      });
      $('inpFontSize').addEventListener('change', (e) => {
        const v = clamp(Number(e.target.value) || 12, 4, 240);
        e.target.value = Math.round(v);
        updateStyleProp('fontSize', v, false);
      });
      $('btnAutoFit').addEventListener('click', () => updateStyleProp('autoFit', !getEditableStyleTarget().autoFit, false, 'Auto-ajustar'));
      ['btnAlignLeft', 'btnAlignCenter', 'btnAlignRight'].forEach(id => $(id).addEventListener('click', () => updateStyleProp('align', $(id).dataset.align, false, 'Alineación')));
      $('inpLineHeight').addEventListener('input', (e) => updateStyleProp('lineHeight', clamp(Number(e.target.value) || 1.18, 0.8, 2.5), false));
      $('inpLetterSpacing').addEventListener('input', (e) => {
        const raw = e.target.value;
        if (raw === '' || raw === '-' || raw === '.') return;
        updateStyleProp('letterSpacing', clamp(Number(raw) || 0, -10, 40), false);
      });
      $('inpLetterSpacing').addEventListener('change', (e) => updateStyleProp('letterSpacing', clamp(Number(e.target.value) || 0, -10, 40), false, 'Separación de letras'));
      $('inpBaselineShift').addEventListener('input', (e) => {
        const raw = e.target.value;
        if (raw === '' || raw === '-') return;
        updateStyleProp('baselineShift', clamp(Number(raw) || 0, -60, 60), false);
      });
      $('inpBaselineShift').addEventListener('change', (e) => updateStyleProp('baselineShift', clamp(Number(e.target.value) || 0, -60, 60), false, 'Desplazamiento vertical'));
      $('inpTextColor').addEventListener('input', (e) => updateStyleProp('color', e.target.value, false));
      $('btnStrokeToggle').addEventListener('click', () => updateStyleProp('strokeEnabled', !getEditableStyleTarget().strokeEnabled, false, 'Trazo'));
      $('inpStrokeColor').addEventListener('input', (e) => updateStyleProp('strokeColor', e.target.value, false));
      $('inpStrokeWidth').addEventListener('input', (e) => updateStyleProp('strokeWidth', clamp(Number(e.target.value) || 0, 0, 28), false));
      $('rngMargin').addEventListener('input', (e) => { const v = clamp(Number(e.target.value) || 12, 2, 40); $('lblMarginVal').textContent = `${v}px`; updateStyleProp('margin', v, true); });
      document.querySelectorAll('.shaper-btn').forEach(btn => btn.addEventListener('click', () => updateStyleProp('shapeBias', btn.dataset.shape, false, 'Forma de texto')));
      $('btnShowOcrBoxes').addEventListener('click', () => { state.showOcrBoxes = !state.showOcrBoxes; syncToolbarUI(); render(); });
      $('btnShowContours').addEventListener('click', () => { state.showContours = !state.showContours; syncToolbarUI(); render(); });

      // ============================================================
      // CAPISHOT TOOL SYSTEM, MENUBAR, RIGHT RAIL & DISCLOSURES
      // ============================================================
      function updateCanvasCursorForTool(altPressed = false) {
        if (state.spacePressed || state.activeTool === 'hand') canvas.style.cursor = 'grab';
        else if (state.activeTool === 'zoom') canvas.style.cursor = altPressed ? 'zoom-out' : 'zoom-in';
        else if (state.activeTool === 'mask') canvas.style.cursor = 'none';
        else if (state.activeTool === 'text' && state.pasteMode) canvas.style.cursor = 'crosshair';
        else if (state.activeTool === 'text' && !state.pasteMode) canvas.style.cursor = 'text';
        else if (state.activeTool === 'perspective') canvas.style.cursor = 'crosshair';
        else canvas.style.cursor = 'default';
      }

      function setActiveTool(tool) {
        state.activeTool = tool;
        state.panTool = (tool === 'hand');
        if (tool === 'perspective') {
          setRightTab('transform', true);
        }
        updateCanvasCursorForTool();
        syncToolbarUI();
      }

      function setPanTool(on) {
        setActiveTool(on ? 'hand' : 'text');
      }

      document.querySelectorAll('.tool-rail-btn[data-tool]').forEach(btn => {
        btn.addEventListener('click', () => setActiveTool(btn.dataset.tool));
      });

      // Mask / Eraser contextual options bar handlers
      if ($('btnMaskModeErase')) {
        $('btnMaskModeErase').addEventListener('click', () => {
          state.maskBrushMode = 'erase';
          syncToolbarUI(); render();
        });
      }
      if ($('btnMaskModeRestore')) {
        $('btnMaskModeRestore').addEventListener('click', () => {
          state.maskBrushMode = 'restore';
          syncToolbarUI(); render();
        });
      }
      if ($('rngMaskSize')) {
        $('rngMaskSize').addEventListener('input', (e) => {
          state.maskBrushSize = clamp(Number(e.target.value) || 28, 4, 160);
          if ($('lblMaskSize')) $('lblMaskSize').textContent = `${state.maskBrushSize}px`;
          render();
        });
      }
      if ($('rngMaskHardness')) {
        $('rngMaskHardness').addEventListener('input', (e) => {
          state.maskBrushHardness = clamp(Number(e.target.value) || 85, 0, 100);
          if ($('lblMaskHardness')) $('lblMaskHardness').textContent = `${state.maskBrushHardness}%`;
        });
      }
      if ($('btnMaskClear')) {
        $('btnMaskClear').addEventListener('click', () => {
          const sel = getSelectedLayer();
          if (!sel || !Array.isArray(sel.maskStrokes) || !sel.maskStrokes.length) return;
          sel.maskStrokes = [];
          pushHistory('Limpiar máscara de texto');
          syncToolbarUI();
          render();
          showToast('Máscara limpiada: texto restaurado por completo.', 'success');
        });
      }

      function applyTextSubMode(m) {
        state.activeTool = 'text';
        state.panTool = false;
        state.textMode = m; state.toolStyle.mode = m === 'multibubble' ? 'bubble' : m;
        const sel = getSelectedTextLayer();
        if (sel && m !== 'multibubble') {
          sel.mode = m; sel.perspectiveEnabled = false;
          sel.offsetX = 0; sel.offsetY = 0;
          computeLayerLayout(sel, true); pushHistory(`Modo ${m}`);
        }
        if (m === 'multibubble') showToast('Modo Multiglobo activo: haz clic en globos unidos para repartir las líneas automáticamente.', 'info');
        updateCanvasCursorForTool();
        syncAllUI(); render();
      }

      ['modeFloating', 'modeNarration', 'modeBubble', 'modeMultiBubble'].forEach(id => {
        $(id).addEventListener('click', () => applyTextSubMode($(id).dataset.mode));
      });

      // Right Studio Icon Rail (switches upper drawer; clicking active collapses upper drawer so Capas expands!)
      function setRightTab(tab, forceOpen = false) {
        const upper = $('rightUpperDrawer');
        const sidebar = $('sidebarRight');
        if (window.innerWidth <= 960) {
          sidebar.classList.remove('collapsed', 'floating');
          const ws = $('mainWorkspace');
          const wasMobileOpen = ws && ws.classList.contains('mob-right-open');
          if (!wasMobileOpen) {
            if (typeof setMobilePanelOpen === 'function') setMobilePanelOpen('right', true);
            forceOpen = true;
          }
        } else if (sidebar.classList.contains('collapsed')) {
          sidebar.classList.remove('collapsed');
          $('resizerRight').classList.remove('hidden');
          forceOpen = true;
          if (typeof syncPanelToggleButtons === 'function') syncPanelToggleButtons();
          requestAnimationFrame(() => resizeCanvas());
          setTimeout(resizeCanvas, 40);
        }
        if (!forceOpen && state.rightTab === tab && !state.upperDrawerCollapsed) {
          state.upperDrawerCollapsed = true;
          upper.classList.add('collapsed');
          document.querySelectorAll('.right-rail-btn[data-drawer]').forEach(b => b.classList.remove('active'));
          return;
        }
        state.rightTab = tab;
        state.upperDrawerCollapsed = false;
        upper.classList.remove('collapsed');
        const titles = {
          layers: 'Propiedades y Globo',
          transform: 'Deformar y Perspectiva',
          studio: 'Marcas de agua y RAWs',
          history: 'Historia'
        };
        $('lblRightDrawerTitle').textContent = titles[tab] || 'Propiedades';
        const map = {
          layers: ['btnRightTabLayers', 'paneRightLayers'],
          transform: ['btnRightTabTransform', 'paneRightTransform'],
          studio: ['btnRightTabStudio', 'paneRightStudio'],
          history: ['btnRightTabHistory', 'paneRightHistory']
        };
        Object.entries(map).forEach(([k, [btnId, paneId]]) => {
          if ($(btnId)) $(btnId).classList.toggle('active', k === tab);
          if ($(paneId)) $(paneId).classList.toggle('active', k === tab);
        });
      }
      $('btnRightTabLayers').addEventListener('click', () => setRightTab('layers'));
      $('btnRightTabTransform').addEventListener('click', () => setRightTab('transform'));
      $('btnRightTabStudio').addEventListener('click', () => setRightTab('studio'));
      $('btnRightTabHistory').addEventListener('click', () => setRightTab('history'));
      $('btnCollapseUpperDrawer').addEventListener('click', () => {
        state.upperDrawerCollapsed = true;
        $('rightUpperDrawer').classList.add('collapsed');
        document.querySelectorAll('.right-rail-btn[data-drawer]').forEach(b => b.classList.remove('active'));
      });

      // Top Dropdown Menubar (desktop absolute + mobile viewport-clamped fixed so scrollable bar never clips menus)
      function resetMenuDropdownPosition(item) {
        const drop = item.querySelector(':scope > .menu-dropdown');
        if (!drop) return;
        drop.style.position = '';
        drop.style.top = '';
        drop.style.left = '';
        drop.style.right = '';
        drop.style.maxHeight = '';
        drop.style.overflowY = '';
      }
      function positionOpenMenuDropdown(item) {
        const drop = item.querySelector(':scope > .menu-dropdown');
        const trigger = item.querySelector(':scope > button');
        if (!drop || !trigger) return;
        if (window.innerWidth > 960) { resetMenuDropdownPosition(item); return; }
        const r = trigger.getBoundingClientRect();
        drop.style.position = 'fixed';
        drop.style.right = 'auto';
        const topPx = Math.round(r.bottom + 3);
        drop.style.top = topPx + 'px';
        drop.style.maxHeight = Math.max(140, Math.round(window.innerHeight - topPx - 12)) + 'px';
        drop.style.overflowY = 'auto';
        const dropW = Math.min(drop.offsetWidth || 236, window.innerWidth - 16);
        let leftPx = drop.classList.contains('align-right') ? (r.right - dropW) : r.left;
        leftPx = clamp(Math.round(leftPx), 8, Math.max(8, Math.round(window.innerWidth - dropW - 8)));
        drop.style.left = leftPx + 'px';
      }
      function closeAllMenus() {
        document.querySelectorAll('.menu-item.open').forEach(m => {
          m.classList.remove('open');
          resetMenuDropdownPosition(m);
        });
      }
      document.querySelectorAll('.menu-item').forEach(item => {
        const trigger = item.querySelector(':scope > button');
        trigger.addEventListener('click', (e) => {
          e.stopPropagation();
          const wasOpen = item.classList.contains('open');
          closeAllMenus();
          if (!wasOpen) {
            item.classList.add('open');
            positionOpenMenuDropdown(item);
          }
        });
        item.addEventListener('mouseenter', () => {
          if (isCoarsePointer()) return;
          if (document.querySelector('.menu-item.open') && !item.classList.contains('open')) {
            closeAllMenus();
            item.classList.add('open');
            positionOpenMenuDropdown(item);
          }
        });
        item.querySelectorAll('.menu-action').forEach(act => {
          act.addEventListener('click', () => closeAllMenus());
        });
      });
      document.addEventListener('click', closeAllMenus);

      // Menu & Contextual Options Bar shortcuts wiring
      $('btnMenuAutoPlace').addEventListener('click', () => $('btnAutoPlaceAll').click());
      $('btnMenuOpenProject').addEventListener('click', () => $('fileProjectInput').click());
      $('btnMenuRecenter').addEventListener('click', () => $('btnRealignSelected').click());
      $('btnMenuStampBoth').addEventListener('click', () => $('btnStampBothCurrent').click());
      $('btnMenuStampAll').addEventListener('click', () => $('btnStampBothAllPages').click());
      $('btnMenuClearLayers').addEventListener('click', () => $('btnClearLayers').click());
      $('btnMenuLoadFont').addEventListener('click', () => $('fileFontInput').click());
      $('btnMenuDetectPcFonts').addEventListener('click', () => { closeAllMenus(); detectAllPCFonts(); });
      $('btnMenuSaveStyle').addEventListener('click', () => $('btnSaveStylePreset').click());
      $('btnMenuNewFolder').addEventListener('click', () => $('btnNewStyleFolder').click());
      $('btnMenuImportStyles').addEventListener('click', () => $('fileStylesImport').click());
      $('btnMenuExportStyles').addEventListener('click', () => $('btnOpenExportStylesModal').click());
      $('btnMenuZoomWidth').addEventListener('click', () => fitWidthToStage());
      $('btnMenuZoomFit').addEventListener('click', () => fitCanvasToStage());
      $('btnMenuZoom100').addEventListener('click', () => $('btnZoom100').click());
      $('btnMenuToggleOcr').addEventListener('click', () => $('btnShowOcrBoxes').click());
      $('btnMenuToggleContours').addEventListener('click', () => $('btnShowContours').click());
      $('btnMenuToggleRaw').addEventListener('click', () => toggleRawOverlay());
      $('btnMenuToggleBottomBar').addEventListener('click', () => {
        closeAllMenus();
        state.showBottomBar = !state.showBottomBar;
        try { localStorage.setItem('zumi_typer_show_bottom_bar_v1', String(state.showBottomBar)); } catch (_) {}
        syncToolbarUI();
      });

      $('btnMenuToggleHyphenation').addEventListener('click', () => {
        closeAllMenus();
        state.autoHyphenate = !state.autoHyphenate;
        try { localStorage.setItem('zumi_typer_hyphenation_v1', String(state.autoHyphenate)); } catch (_) {}
        state.layers.forEach(l => {
          if (!isWatermarkLayer(l)) computeLayerLayout(l, false);
        });
        syncAllUI();
        render();
        scheduleSessionAutoSave();
        showToast(state.autoHyphenate ? 'Separación silábica (-) activada.' : 'Separación silábica (-) desactivada.', 'info');
      });
      if ($('textToolModeBar')) {
        $('textToolModeBar').addEventListener('wheel', (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            e.stopPropagation();
            $('textToolModeBar').scrollLeft += e.deltaY;
          }
        }, { passive: false });
      }
      $('btnMenuResetPanels').addEventListener('click', () => {
        ['sidebarLeft', 'sidebarRight'].forEach(id => {
          const p = $(id); p.classList.remove('collapsed', 'floating');
          p.style.left = ''; p.style.top = ''; p.style.height = ''; p.style.width = '';
        });
        $('resizerLeft').classList.remove('hidden'); $('resizerRight').classList.remove('hidden');
        state.showBottomBar = true;
        try { localStorage.setItem('zumi_typer_show_bottom_bar_v1', 'true'); } catch (_) {}
        setRightTab('layers', true);
        syncToolbarUI();
        setTimeout(resizeCanvas, 30);
      });
      $('btnQuickExportLossy').addEventListener('click', () => { closeAllMenus(); openExportModal('single', 'images'); });
      $('btnQuickExportPsd').addEventListener('click', () => { closeAllMenus(); $('btnExportPsd').click(); });
      $('btnQuickExportZipLossy').addEventListener('click', () => { closeAllMenus(); openExportModal('batch', 'images'); });
      $('btnQuickExportZipPsd').addEventListener('click', () => { closeAllMenus(); openExportModal('batch', 'psd'); });
      $('btnMenuExportZipLossy').addEventListener('click', () => { closeAllMenus(); openExportModal('batch', 'images'); });
      $('btnMenuExportZipPsd').addEventListener('click', () => { closeAllMenus(); openExportModal('batch', 'psd'); });
      $('btnQuickSaveProject').addEventListener('click', () => { closeAllMenus(); $('btnSaveProject').click(); });
      $('btnMenuRestoreSession').addEventListener('click', () => { closeAllMenus(); restoreLatestSavedSessionManually(); });
      $('btnEmptyRestoreSession').addEventListener('click', () => restoreLatestSavedSessionManually());
      $('btnSaveSessionNow').addEventListener('click', () => { closeAllMenus(); saveSessionToIndexedDB({ manual: true }); });
      $('btnClearSavedSession').addEventListener('click', async () => {
        closeAllMenus();
        const ok = await confirmStudioAction({
          title: 'Borrar sesión guardada',
          message: 'Se eliminará el respaldo local guardado en este dispositivo. Tus estilos y fuentes guardadas no se verán afectados.',
          confirmLabel: 'Borrar sesión',
          danger: true
        });
        if (ok) clearSavedSession(false);
      });
      $('btnSessionResume').addEventListener('click', () => restoreLatestSavedSessionManually());
      $('btnSessionDiscard').addEventListener('click', () => clearSavedSession(true));

      let _confirmActionResolve = null;
      function confirmStudioAction({ title = 'Confirmar acción', message = '¿Deseas continuar?', confirmLabel = 'Confirmar', danger = true } = {}) {
        return new Promise((resolve) => {
          _confirmActionResolve = resolve;
          $('lblConfirmActionTitle').textContent = title;
          $('lblConfirmActionMsg').textContent = message;
          const okBtn = $('btnOkConfirmModal');
          okBtn.textContent = confirmLabel;
          okBtn.style.background = danger ? '#c53b54' : '';
          okBtn.style.borderColor = danger ? '#e0536d' : '';
          $('confirmActionModal').classList.add('open');
          okBtn.focus();
        });
      }
      function closeConfirmActionModal(result = false) {
        $('confirmActionModal').classList.remove('open');
        const res = _confirmActionResolve;
        _confirmActionResolve = null;
        if (res) res(!!result);
      }
      $('btnCloseConfirmModal').addEventListener('click', () => closeConfirmActionModal(false));
      $('btnCancelConfirmModal').addEventListener('click', () => closeConfirmActionModal(false));
      $('btnOkConfirmModal').addEventListener('click', () => closeConfirmActionModal(true));

      function cloneLayerForDuplicate(source, dx = 14, dy = 14) {
        if (!source) return null;
        const srcIdx = state.layers.findIndex(l => l.id === source.id);
        const dup = {
          ...source,
          id: uid(isWatermarkLayer(source) ? 'wm' : 'layer'),
          lineIndex: null,
          locked: false,
          offsetX: (source.offsetX || 0) + dx,
          offsetY: (source.offsetY || 0) + dy,
          ocrBox: source.ocrBox ? { ...source.ocrBox } : null,
          quad: source.quad ? source.quad.map(p => ({ ...p })) : null,
          richSpans: Array.isArray(source.richSpans) && source.richSpans.length ? source.richSpans.map(sp => ({ ...sp })) : [],
          maskStrokes: cloneMaskStrokes(source.maskStrokes),
          transform: makeDefaultTransform(source.transform || {}),
          style: cloneStyle(source.style),
          geometry: source.geometry,
          layout: null,
          renderCache: null
        };
        if (!isWatermarkLayer(dup)) computeLayerLayout(dup, false);
        const insertAt = srcIdx >= 0 ? srcIdx + 1 : state.layers.length;
        state.layers.splice(insertAt, 0, dup);
        setSingleSelectedLayer(dup.id);
        return dup;
      }

      function duplicateSelectedLayerAction() {
        const targets = getSelectedLayers();
        if (!targets.length) { showToast('Selecciona al menos una capa para duplicar.', 'info'); return; }
        const newIds = [];
        for (const src of targets) {
          const dup = cloneLayerForDuplicate(src, 14, 14);
          if (dup) newIds.push(dup.id);
        }
        if (newIds.length) {
          state.selectedLayerIds = newIds;
          state.selectedLayerId = newIds[newIds.length - 1];
        }
        pushHistory(newIds.length > 1 ? `Duplicar ${newIds.length} capas` : 'Duplicar capa');
        syncAllUI(); render();
        showToast(newIds.length > 1 ? `${newIds.length} capas duplicadas.` : 'Capa duplicada.', 'success');
      }

      function toggleSelectedLayersVisibility() {
        const targets = getSelectedLayers();
        if (!targets.length) return;
        const primary = getSelectedLayer() || targets[0];
        const nextVis = !primary.visible;
        targets.forEach(l => { l.visible = nextVis; });
        pushHistory(nextVis ? 'Mostrar capa(s)' : 'Ocultar capa(s)');
        syncAllUI(); render();
      }

      function toggleSelectedLayersLock() {
        const targets = getSelectedLayers();
        if (!targets.length) return;
        const primary = getSelectedLayer() || targets[0];
        const nextLock = !primary.locked;
        targets.forEach(l => { l.locked = nextLock; });
        pushHistory(nextLock ? 'Bloquear capa(s)' : 'Desbloquear capa(s)');
        syncAllUI(); render();
      }

      function snapshotLayerForTransfer(source) {
        const b = getLayerVisualBounds(source);
        const snap = {
          kind: source.kind || 'text',
          wmKind: source.wmKind || null,
          assetId: source.assetId || null,
          wmScale: source.wmScale ?? null,
          wmOpacity: source.wmOpacity ?? null,
          wmBlend: source.wmBlend || 'source-over',
          text: source.text,
          mode: source.mode,
          seedX: source.seedX,
          seedY: source.seedY,
          x: source.x, y: source.y, w: source.w, h: source.h,
          offsetX: source.offsetX || 0, offsetY: source.offsetY || 0,
          ocrBox: source.ocrBox ? { ...source.ocrBox } : null,
          manualWidth: source.manualWidth || null,
          manualHeight: source.manualHeight || null,
          visible: source.visible !== false,
          perspectiveEnabled: !!source.perspectiveEnabled,
          quad: source.quad ? source.quad.map(p => ({ ...p })) : null,
          richSpans: Array.isArray(source.richSpans) && source.richSpans.length ? source.richSpans.map(sp => ({ ...sp })) : [],
          maskStrokes: cloneMaskStrokes(source.maskStrokes),
          transform: makeDefaultTransform(source.transform || {}),
          style: cloneStyle(source.style),
          _renderedFontSize: (source.layout && source.layout.fontSize) ? source.layout.fontSize : source.style.fontSize,
          _visualBounds: { ...b }
        };
        return snap;
      }

      function materializeTransferredLayers(snaps, targetPageW, targetPageH, targetCenterX, targetCenterY, isDifferentPage) {
        if (!Array.isArray(snaps) || !snaps.length) return [];
        // Compute group bounding box from original visual bounds so relative positions stay 100% intact
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const sn of snaps) {
          const b = sn._visualBounds || { x: sn.x || 0, y: sn.y || 0, w: sn.w || 60, h: sn.h || 30 };
          if (b.x < minX) minX = b.x;
          if (b.y < minY) minY = b.y;
          if (b.x + b.w > maxX) maxX = b.x + b.w;
          if (b.y + b.h > maxY) maxY = b.y + b.h;
        }
        const grpCx = isFinite(minX) ? (minX + maxX) / 2 : 0;
        const grpCy = isFinite(minY) ? (minY + maxY) / 2 : 0;
        let shiftX = 0, shiftY = 0;
        if (targetCenterX !== null && targetCenterY !== null) {
          shiftX = Math.round(targetCenterX - grpCx);
          shiftY = Math.round(targetCenterY - grpCy);
        } else if (isDifferentPage) {
          // If group would fall outside destination page bounds, bring it safely inside
          const outOfBounds = maxX < 10 || minX > targetPageW - 10 || maxY < 10 || minY > targetPageH - 10;
          if (outOfBounds) {
            shiftX = Math.round(targetPageW / 2 - grpCx);
            shiftY = Math.round(Math.min(targetPageH / 2, 420) - grpCy);
          }
        } else {
          shiftX = 16; shiftY = 16;
        }

        const created = [];
        for (const sn of snaps) {
          const isWm = sn.kind === 'watermark';
          const st = cloneStyle(sn.style);
          const vb = sn._visualBounds || { x: sn.x || 0, y: sn.y || 0, w: sn.w || 80, h: sn.h || 30 };
          let nextMode = sn.mode;
          let nextX = (sn.x || 0) + shiftX;
          let nextY = (sn.y || 0) + shiftY;
          let nextW = sn.w || vb.w;
          let nextH = sn.h || vb.h;
          let nextSeedX = (sn.seedX || (vb.x + vb.w / 2)) + shiftX;
          let nextSeedY = (sn.seedY || (vb.y + vb.h / 2)) + shiftY;
          let nextOffX = sn.offsetX || 0;
          let nextOffY = sn.offsetY || 0;
          let nextOcrBox = sn.ocrBox ? { ...sn.ocrBox, x: sn.ocrBox.x + shiftX, y: sn.ocrBox.y + shiftY } : null;
          let nextQuad = sn.quad ? sn.quad.map(p => ({ x: p.x + shiftX, y: p.y + shiftY })) : null;

          // On a different page, convert bubble layers to clean borderless box/floating so they never flood-fill unrelated artwork!
          if (!isWm && isDifferentPage && nextMode === 'bubble') {
            nextMode = 'narration';
            st.boxBgEnabled = false;
            st.autoFit = false;
            st.fontSize = clamp(Math.round(sn._renderedFontSize || st.fontSize || 24), 4, 240);
            nextX = vb.x + shiftX;
            nextY = vb.y + shiftY;
            nextW = Math.max(36, Math.round(vb.w + 18));
            nextH = Math.max(24, Math.round(vb.h + 12));
            nextOffX = 0;
            nextOffY = 0;
            nextOcrBox = null;
          }

          const layer = {
            id: uid(isWm ? 'wm' : 'layer'),
            kind: sn.kind || 'text',
            wmKind: sn.wmKind || null,
            assetId: sn.assetId || null,
            wmScale: sn.wmScale ?? null,
            wmOpacity: sn.wmOpacity ?? null,
            wmBlend: sn.wmBlend || 'source-over',
            lineIndex: null,
            text: sn.text,
            mode: nextMode,
            seedX: nextSeedX,
            seedY: nextSeedY,
            x: nextX, y: nextY, w: nextW, h: nextH,
            offsetX: nextOffX, offsetY: nextOffY,
            ocrBox: nextOcrBox,
            manualWidth: sn.manualWidth || null,
            manualHeight: sn.manualHeight || null,
            visible: sn.visible !== false,
            locked: false,
            perspectiveEnabled: !!sn.perspectiveEnabled,
            quad: nextQuad,
            richSpans: Array.isArray(sn.richSpans) ? sn.richSpans.map(sp => ({ ...sp })) : [],
            maskStrokes: cloneMaskStrokes(sn.maskStrokes),
            transform: makeDefaultTransform(sn.transform || {}),
            style: st,
            geometry: null,
            layout: null,
            renderCache: null
          };
          created.push(layer);
        }
        return created;
      }

      function copySelectedLayersToClipboard() {
        const targets = getSelectedLayers();
        if (!targets.length) { showToast('Selecciona al menos una capa para copiar.', 'info'); return; }
        state.layerClipboard = targets.map(snapshotLayerForTransfer);
        state.layerClipboardSourcePageId = state.pages[state.activePageIndex]?.id || null;
        showToast(targets.length > 1 ? `${targets.length} capas copiadas (Ctrl+V para pegar en cualquier página).` : 'Capa copiada (Ctrl+V para pegar en cualquier página).', 'success');
      }

      function pasteLayersFromClipboard() {
        if (!state.layerClipboard || !state.layerClipboard.length) {
          showToast('No hay capas copiadas en el portapapeles.', 'info');
          return;
        }
        if (!state.bgCanvas) { showToast('Abre una imagen primero para pegar capas.', 'warn'); return; }
        const curPageId = state.pages[state.activePageIndex]?.id || null;
        const isDiffPage = !!(state.layerClipboardSourcePageId && curPageId && state.layerClipboardSourcePageId !== curPageId);
        // If pasting onto a different page, drop right into the center of the user's current visible viewport!
        let centerX = null, centerY = null;
        if (isDiffPage) {
          const vpCenter = screenToImage((stage.clientWidth || 800) / 2, (stage.clientHeight || 600) / 2);
          centerX = clamp(vpCenter.x, 40, Math.max(40, state.imgWidth - 40));
          centerY = clamp(vpCenter.y, 40, Math.max(40, state.imgHeight - 40));
        }
        const pasted = materializeTransferredLayers(state.layerClipboard, state.imgWidth, state.imgHeight, centerX, centerY, isDiffPage);
        pasted.forEach(l => {
          state.layers.push(l);
          if (!isWatermarkLayer(l)) computeLayerLayout(l, false);
        });
        state.selectedLayerIds = pasted.map(l => l.id);
        state.selectedLayerId = pasted[pasted.length - 1]?.id || null;
        pushHistory(pasted.length > 1 ? `Pegar ${pasted.length} capas` : 'Pegar capa');
        syncAllUI(); render();
        showToast(pasted.length > 1 ? `${pasted.length} capas pegadas y seleccionadas.` : 'Capa pegada.', 'success');
      }

      function layerHasFxStyle(l) {
        if (!l || isWatermarkLayer(l) || !l.style) return false;
        const s = l.style, fx = s.fx || {}, w = s.warp || {};
        return !!(s.strokeEnabled || fx.gradEnabled || fx.strokeGradEnabled || fx.stroke2Enabled || fx.patternEnabled || fx.shadowEnabled || fx.glowEnabled || fx.motionEnabled || (w.type && w.type !== 'none'));
      }

      function copyLayerStyleAction() {
        const sel = getSelectedTextLayer();
        if (!sel) { showToast('Selecciona una capa de texto para copiar su estilo.', 'info'); return; }
        const s = sel.style;
        state.layerStyleClipboard = {
          color: s.color,
          strokeEnabled: !!s.strokeEnabled,
          strokeColor: s.strokeColor,
          strokeWidth: Number(s.strokeWidth ?? 4),
          fx: makeDefaultFx(s.fx || {}),
          warp: makeDefaultWarp(s.warp || {})
        };
        showToast('Estilo de capa copiado (degradado, trazos, resplandor, sombra y efectos).', 'success');
      }

      function pasteLayerStyleAction() {
        if (!state.layerStyleClipboard) { showToast('Primero copia el estilo de una capa.', 'info'); return; }
        const targets = getSelectedLayers().filter(l => !isWatermarkLayer(l));
        if (!targets.length) { showToast('Selecciona al menos una capa de texto para pegar el estilo.', 'info'); return; }
        const clip = state.layerStyleClipboard;
        targets.forEach(l => {
          l.style.color = clip.color;
          l.style.strokeEnabled = !!clip.strokeEnabled;
          l.style.strokeColor = clip.strokeColor;
          l.style.strokeWidth = Number(clip.strokeWidth ?? 4);
          l.style.fx = makeDefaultFx(clip.fx || {});
          l.style.warp = makeDefaultWarp(clip.warp || {});
          rebuildLayerRenderCache(l);
        });
        pushHistory(targets.length > 1 ? `Pegar estilo de capa (${targets.length})` : 'Pegar estilo de capa');
        syncAllUI(); render();
        showToast(targets.length > 1 ? `Estilo de capa pegado en ${targets.length} capas.` : 'Estilo de capa pegado.', 'success');
      }

      function clearLayerStyleAction() {
        const targets = getSelectedLayers().filter(l => !isWatermarkLayer(l));
        if (!targets.length) return;
        targets.forEach(l => {
          l.style.strokeEnabled = false;
          l.style.fx = makeDefaultFx();
          l.style.warp = makeDefaultWarp();
          rebuildLayerRenderCache(l);
        });
        pushHistory(targets.length > 1 ? `Limpiar estilo de capa (${targets.length})` : 'Limpiar estilo de capa');
        syncAllUI(); render();
        showToast('Estilo de capa limpiado.', 'info');
      }

      function closeLayerContextMenu() {
        if ($('layerContextMenu')) $('layerContextMenu').classList.remove('open');
        if ($('ctxLayerStyleWrap')) $('ctxLayerStyleWrap').classList.remove('sub-open');
      }

      function openLayerContextMenu(clientX, clientY) {
        const menu = $('layerContextMenu');
        if (!menu) return;
        const targets = getSelectedLayers();
        const hasSel = targets.length > 0;
        const primary = getSelectedLayer() || targets[0] || null;
        $('ctxLayerDuplicate').disabled = !hasSel;
        $('ctxLayerDupInto').disabled = !hasSel || state.pages.length === 0;
        $('ctxLayerCopy').disabled = !hasSel;
        $('ctxLayerPaste').disabled = !(state.layerClipboard && state.layerClipboard.length > 0);
        $('ctxLayerVis').disabled = !hasSel;
        $('ctxLayerLock').disabled = !hasSel;
        $('ctxLayerDelete').disabled = !hasSel;
        if ($('lblCtxLayerVis')) $('lblCtxLayerVis').textContent = (primary && !primary.visible) ? 'Mostrar capa(s)' : 'Ocultar capa(s)';
        if ($('lblCtxLayerLock')) $('lblCtxLayerLock').textContent = (primary && primary.locked) ? 'Desbloquear capa(s)' : 'Bloquear capa(s)';

        menu.classList.add('open');
        const mw = menu.offsetWidth || 210, mh = menu.offsetHeight || 220;
        const x = clamp(clientX, 8, Math.max(8, window.innerWidth - mw - 8));
        const y = clamp(clientY, 8, Math.max(8, window.innerHeight - mh - 8));
        const textTargets = targets.filter(l => !isWatermarkLayer(l));
        const hasTextSel = textTargets.length > 0;
        const hasAnyFx = textTargets.some(layerHasFxStyle);
        if ($('ctxLayerStyleTrigger')) $('ctxLayerStyleTrigger').disabled = !hasTextSel;
        if ($('ctxLayerStyleCopy')) $('ctxLayerStyleCopy').disabled = !hasTextSel;
        if ($('ctxLayerStylePaste')) $('ctxLayerStylePaste').disabled = !(hasTextSel && state.layerStyleClipboard);
        if ($('ctxLayerStyleClear')) $('ctxLayerStyleClear').disabled = !hasAnyFx;

        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
        if ($('ctxLayerStyleWrap')) {
          $('ctxLayerStyleWrap').classList.toggle('open-left', x + mw + 150 > window.innerWidth);
          $('ctxLayerStyleWrap').classList.remove('sub-open');
        }
      }

      function openDuplicateIntoModal() {
        const targets = getSelectedLayers();
        if (!targets.length) { showToast('Selecciona al menos una capa primero.', 'info'); return; }
        if (!state.pages.length) { showToast('No hay páginas abiertas.', 'warn'); return; }
        const sel = $('selDupIntoPage');
        sel.innerHTML = '';
        let defaultIdx = state.activePageIndex;
        state.pages.forEach((pg, idx) => {
          const opt = document.createElement('option');
          opt.value = String(idx);
          opt.textContent = `${idx + 1}. ${pg.name}${idx === state.activePageIndex ? ' (actual)' : ''}`;
          sel.appendChild(opt);
        });
        // Default to previous or next page if multiple pages are open
        if (state.pages.length > 1) {
          defaultIdx = state.activePageIndex > 0 ? state.activePageIndex - 1 : 1;
        }
        sel.value = String(defaultIdx);
        $('lblDupIntoSummary').textContent = targets.length > 1
          ? `${targets.length} capas seleccionadas se duplicarán juntas conservando su posición relativa.`
          : `1 capa seleccionada: «${String(targets[0].text || '').slice(0, 34)}»`;
        $('duplicateIntoModal').classList.add('open');
      }

      function closeDuplicateIntoModal() {
        if ($('duplicateIntoModal')) $('duplicateIntoModal').classList.remove('open');
      }

      function runDuplicateIntoPage() {
        const targets = getSelectedLayers();
        if (!targets.length) { closeDuplicateIntoModal(); return; }
        const targetIdx = Number($('selDupIntoPage').value);
        if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= state.pages.length) {
          closeDuplicateIntoModal(); return;
        }
        const switchAfter = !!$('chkDupIntoSwitch').checked;
        const snaps = targets.map(snapshotLayerForTransfer);
        const isDiff = targetIdx !== state.activePageIndex;
        saveActivePageState();
        closeDuplicateIntoModal();

        if (!isDiff) {
          const duped = materializeTransferredLayers(snaps, state.imgWidth, state.imgHeight, null, null, false);
          duped.forEach(l => {
            state.layers.push(l);
            if (!isWatermarkLayer(l)) computeLayerLayout(l, false);
          });
          state.selectedLayerIds = duped.map(l => l.id);
          state.selectedLayerId = duped[duped.length - 1]?.id || null;
          pushHistory(duped.length > 1 ? `Duplicar ${duped.length} capas` : 'Duplicar capa');
          syncAllUI(); render();
          showToast(`${duped.length} capa${duped.length === 1 ? '' : 's'} duplicada${duped.length === 1 ? '' : 's'} en esta página.`, 'success');
          return;
        }

        const dstPage = state.pages[targetIdx];
        const duped = materializeTransferredLayers(snaps, dstPage.imgWidth || state.imgWidth, dstPage.imgHeight || state.imgHeight, null, null, true);
        if (switchAfter) {
          switchToPage(targetIdx);
          // Place cleanly near center of destination viewport if out of view
          const vpCenter = screenToImage((stage.clientWidth || 800) / 2, (stage.clientHeight || 600) / 2);
          const placed = materializeTransferredLayers(
            snaps,
            state.imgWidth,
            state.imgHeight,
            clamp(vpCenter.x, 40, Math.max(40, state.imgWidth - 40)),
            clamp(vpCenter.y, 40, Math.max(40, state.imgHeight - 40)),
            true
          );
          placed.forEach(l => {
            state.layers.push(l);
            if (!isWatermarkLayer(l)) computeLayerLayout(l, false);
          });
          state.selectedLayerIds = placed.map(l => l.id);
          state.selectedLayerId = placed[placed.length - 1]?.id || null;
          pushHistory(`Duplicar ${placed.length} capa(s) desde otra pág.`);
          syncAllUI(); render();
          showToast(`${placed.length} capa${placed.length === 1 ? '' : 's'} duplicada${placed.length === 1 ? '' : 's'} en ${dstPage.name}.`, 'success');
        } else {
          dstPage.layers = Array.isArray(dstPage.layers) ? dstPage.layers : [];
          duped.forEach(l => dstPage.layers.push(l));
          renderPageTabs();
          scheduleSessionAutoSave(800);
          showToast(`${duped.length} capa${duped.length === 1 ? '' : 's'} enviada${duped.length === 1 ? '' : 's'} a ${dstPage.name}.`, 'success');
        }
      }

      document.addEventListener('pointerdown', (e) => {
        const menu = $('layerContextMenu');
        if (menu && menu.classList.contains('open') && (!e.target || !e.target.closest('#layerContextMenu'))) {
          closeLayerContextMenu();
        }
      });
      $('ctxLayerDuplicate').addEventListener('click', () => { closeLayerContextMenu(); duplicateSelectedLayerAction(); });
      $('ctxLayerDupInto').addEventListener('click', () => { closeLayerContextMenu(); openDuplicateIntoModal(); });
      $('ctxLayerCopy').addEventListener('click', () => { closeLayerContextMenu(); copySelectedLayersToClipboard(); });
      $('ctxLayerPaste').addEventListener('click', () => { closeLayerContextMenu(); pasteLayersFromClipboard(); });
      $('ctxLayerVis').addEventListener('click', () => { closeLayerContextMenu(); toggleSelectedLayersVisibility(); });
      $('ctxLayerLock').addEventListener('click', () => { closeLayerContextMenu(); toggleSelectedLayersLock(); });
      $('ctxLayerDelete').addEventListener('click', () => { closeLayerContextMenu(); deleteSelectedLayerAction(); });
      if ($('ctxLayerStyleTrigger')) $('ctxLayerStyleTrigger').addEventListener('click', (e) => { e.stopPropagation(); $('ctxLayerStyleWrap').classList.toggle('sub-open'); });
      if ($('ctxLayerStyleCopy')) $('ctxLayerStyleCopy').addEventListener('click', () => { closeLayerContextMenu(); copyLayerStyleAction(); });
      if ($('ctxLayerStylePaste')) $('ctxLayerStylePaste').addEventListener('click', () => { closeLayerContextMenu(); pasteLayerStyleAction(); });
      if ($('ctxLayerStyleClear')) $('ctxLayerStyleClear').addEventListener('click', () => { closeLayerContextMenu(); clearLayerStyleAction(); });

      $('btnMenuCopyLayers').addEventListener('click', () => { closeAllMenus(); copySelectedLayersToClipboard(); });
      $('btnMenuPasteLayers').addEventListener('click', () => { closeAllMenus(); pasteLayersFromClipboard(); });
      $('btnMenuDuplicateInto').addEventListener('click', () => { closeAllMenus(); openDuplicateIntoModal(); });

      $('btnCloseDupIntoModal').addEventListener('click', closeDuplicateIntoModal);
      $('btnCancelDupIntoModal').addEventListener('click', closeDuplicateIntoModal);
      $('duplicateIntoModal').addEventListener('click', (e) => { if (e.target === $('duplicateIntoModal')) closeDuplicateIntoModal(); });
      $('btnConfirmDupInto').addEventListener('click', runDuplicateIntoPage);

      $('btnLayerVis').addEventListener('click', toggleSelectedLayersVisibility);
      $('btnLayerLock').addEventListener('click', toggleSelectedLayersLock);
      $('btnLayerDuplicate').addEventListener('click', () => duplicateSelectedLayerAction());

      // Smooth drag-to-reorder layers (works with mouse, stylus, and touch via Pointer Events)
      let suppressNextLayerClick = false;
      (function initLayerDragReorder() {
        const container = $('layersContainer');
        if (!container) return;
        let dragState = null;

        function clearDropIndicators() {
          container.querySelectorAll('.layer-drop-above, .layer-drop-below, .layer-dragging').forEach(el => {
            el.classList.remove('layer-drop-above', 'layer-drop-below', 'layer-dragging');
          });
        }

        function reorderLayersByVisualDrop(draggedId, targetId, placeAbove) {
          if (!draggedId || !targetId || draggedId === targetId) return false;
          const visual = state.layers.slice().reverse();
          const fromV = visual.findIndex(l => l.id === draggedId);
          if (fromV < 0) return false;
          const [moved] = visual.splice(fromV, 1);
          const targetV = visual.findIndex(l => l.id === targetId);
          if (targetV < 0) return false;
          const insertV = placeAbove ? targetV : targetV + 1;
          visual.splice(insertV, 0, moved);
          const nextArr = visual.reverse();
          const changed = nextArr.some((l, i) => state.layers[i] !== l);
          if (!changed) return false;
          state.layers = nextArr;
          return true;
        }

        container.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          if (e.target.closest('button[data-act]')) return;
          const row = e.target.closest('.layer-item[data-layer-id]');
          if (!row || state.layers.length < 2) return;
          const isTouch = e.pointerType === 'touch';
          const scrollable = container.scrollHeight > container.clientHeight + 4;
          dragState = {
            pointerId: e.pointerId,
            layerId: row.dataset.layerId,
            rowEl: row,
            startY: e.clientY,
            active: false,
            readyForTouch: !isTouch || !scrollable,
            touchTimer: null,
            dropTargetId: null,
            dropAbove: true
          };
          if (isTouch && scrollable) {
            dragState.touchTimer = setTimeout(() => {
              if (dragState) {
                dragState.readyForTouch = true;
                dragState.rowEl.classList.add('layer-dragging');
              }
            }, 220);
          }
        });

        window.addEventListener('pointermove', (e) => {
          if (!dragState || e.pointerId !== dragState.pointerId) return;
          const dy = Math.abs(e.clientY - dragState.startY);
          if (!dragState.active) {
            if (!dragState.readyForTouch) {
              if (dy > 8) {
                clearTimeout(dragState.touchTimer);
                clearDropIndicators();
                dragState = null;
              }
              return;
            }
            if (dy < 6) return;
            dragState.active = true;
            dragState.rowEl.classList.add('layer-dragging');
          }
          e.preventDefault();
          const rows = [...container.querySelectorAll('.layer-item[data-layer-id]')];
          rows.forEach(r => r.classList.remove('layer-drop-above', 'layer-drop-below'));
          let bestRow = null;
          let bestAbove = true;
          for (const r of rows) {
            const rect = r.getBoundingClientRect();
            if (e.clientY <= rect.top + rect.height / 2) {
              bestRow = r; bestAbove = true; break;
            }
            bestRow = r; bestAbove = false;
          }
          if (bestRow && bestRow.dataset.layerId !== dragState.layerId) {
            bestRow.classList.add(bestAbove ? 'layer-drop-above' : 'layer-drop-below');
            dragState.dropTargetId = bestRow.dataset.layerId;
            dragState.dropAbove = bestAbove;
          } else {
            dragState.dropTargetId = null;
          }
        }, { passive: false });

        function finishLayerDrag(e) {
          if (!dragState || (e && e.pointerId !== undefined && e.pointerId !== dragState.pointerId)) return;
          clearTimeout(dragState.touchTimer);
          const ds = dragState;
          dragState = null;
          clearDropIndicators();
          if (ds.active) {
            suppressNextLayerClick = true;
            setTimeout(() => { suppressNextLayerClick = false; }, 60);
            if (ds.dropTargetId && reorderLayersByVisualDrop(ds.layerId, ds.dropTargetId, ds.dropAbove)) {
              setSingleSelectedLayer(ds.layerId);
              pushHistory('Reordenar capa');
              syncAllUI(); render();
            }
          }
        }
        window.addEventListener('pointerup', finishLayerDrag);
        window.addEventListener('pointercancel', finishLayerDrag);
      })();

      // Universal Floating Studio Tooltip (works on desktop mouse AND tablet stylus hover without clipping!)
      (function initUniversalStudioTooltips() {
        const tip = $('studioTooltip');
        if (!tip) return;
        let currentTarget = null;
        let showTimer = null;
        let lastHideTime = 0;

        function getTipText(el) {
          if (!el) return '';
          const nativeTitle = el.getAttribute('title');
          if (nativeTitle) {
            el.setAttribute('data-studio-tip', nativeTitle);
            el.removeAttribute('title');
            return nativeTitle.trim();
          }
          return String(el.getAttribute('data-tip') || el.getAttribute('data-studio-tip') || '').trim();
        }

        function hideTip() {
          clearTimeout(showTimer);
          showTimer = null;
          if (!tip.hidden) {
            tip.classList.remove('visible');
            tip.hidden = true;
            lastHideTime = Date.now();
          }
          currentTarget = null;
        }

        function positionAndShow(el) {
          const text = getTipText(el);
          if (!text || !document.body.contains(el)) { hideTip(); return; }
          tip.textContent = text;
          tip.hidden = false;
          tip.classList.remove('visible');
          const r = el.getBoundingClientRect();
          const tr = tip.getBoundingClientRect();
          const gap = 8;
          let left = r.left + r.width / 2 - tr.width / 2;
          let top = r.top - tr.height - gap;

          if (el.classList.contains('tool-rail-btn')) {
            left = r.right + gap;
            top = r.top + r.height / 2 - tr.height / 2;
          } else if (el.classList.contains('right-rail-btn')) {
            left = r.left - tr.width - gap;
            top = r.top + r.height / 2 - tr.height / 2;
          } else if (top < 8) {
            top = r.bottom + gap;
          }

          left = clamp(Math.round(left), 8, Math.max(8, window.innerWidth - tr.width - 8));
          top = clamp(Math.round(top), 8, Math.max(8, window.innerHeight - tr.height - 8));
          tip.style.left = `${left}px`;
          tip.style.top = `${top}px`;
          tip.classList.add('visible');
        }

        document.addEventListener('pointerover', (e) => {
          if (e.pointerType === 'touch') return;
          const el = e.target && e.target.closest ? e.target.closest('[data-tip], [title], [data-studio-tip]') : null;
          if (!el) { hideTip(); return; }
          if (el === currentTarget) return;
          // Immediately absorb native title so browser doesn't render a duplicate OS tooltip
          const text = getTipText(el);
          if (!text) { hideTip(); return; }
          clearTimeout(showTimer);
          currentTarget = el;
          const warm = (Date.now() - lastHideTime) < 600 || !tip.hidden;
          showTimer = setTimeout(() => {
            if (currentTarget === el) positionAndShow(el);
          }, warm ? 40 : 240);
        });

        document.addEventListener('pointerout', (e) => {
          if (!currentTarget) return;
          const next = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tip], [title], [data-studio-tip]') : null;
          if (next !== currentTarget) hideTip();
        });

        document.addEventListener('pointerdown', hideTip, true);
        window.addEventListener('scroll', hideTip, true);
        window.addEventListener('wheel', hideTip, { passive: true });
        window.addEventListener('keydown', hideTip);
      })();

      // Top bar visual font picker popover
      function renderTopFontPopoverList(filterText = '') {
        const listEl = $('topFontPreviewList');
        const selEl = $('selFontFamily');
        if (!listEl || !selEl) return;
        const q = String(filterText || '').trim().toLowerCase();
        const currentVal = normalizeFontName(selEl.value || 'Comic Neue');
        const fonts = [...selEl.options].map(o => normalizeFontName(o.value)).filter(Boolean);
        const filtered = q ? fonts.filter(f => f.toLowerCase().includes(q)) : fonts;
        listEl.innerHTML = '';
        if (!filtered.length) {
          const empty = document.createElement('div');
          empty.style.cssText = 'padding:9px;font-size:11px;color:var(--text-muted);text-align:center;';
          empty.textContent = 'Sin coincidencias.';
          listEl.appendChild(empty);
          return;
        }
        const pillLabels = { pc: 'Sistema', saved: 'Guardada', web: 'Web' };
        const frag = document.createDocumentFragment();
        filtered.forEach(fam => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'font-preview-item' + (fam === currentVal ? ' active' : '');
          const nameCol = document.createElement('span');
          nameCol.className = 'font-preview-name-col';
          const nameSpan = document.createElement('span');
          nameSpan.className = 'font-preview-name';
          nameSpan.textContent = fam;
          const origin = getFontOrigin(fam);
          const pill = document.createElement('span');
          pill.className = `font-origin-pill ${origin}`;
          pill.textContent = pillLabels[origin] || 'Local';
          nameCol.appendChild(nameSpan);
          nameCol.appendChild(pill);
          const sample = document.createElement('span');
          sample.className = 'font-preview-sample';
          sample.style.fontFamily = `"${fam}", sans-serif`;
          sample.textContent = 'AaBbCc';
          btn.appendChild(nameCol);
          btn.appendChild(sample);
          btn.addEventListener('click', () => {
            $('topFontPopover').classList.remove('open');
            $('btnTopFontPicker').classList.remove('open');
            updateStyleProp('fontFamily', fam, false, 'Fuente');
          });
          frag.appendChild(btn);
        });
        listEl.appendChild(frag);
      }

      function toggleTopFontPopover(forceState = null) {
        const pop = $('topFontPopover');
        const btn = $('btnTopFontPicker');
        if (!pop || !btn) return;
        const willOpen = forceState !== null ? !!forceState : !pop.classList.contains('open');
        if (!willOpen) {
          pop.classList.remove('open');
          btn.classList.remove('open');
          return;
        }
        closeAllMenus();
        if ($('fxPopover').classList.contains('open')) $('fxPopover').classList.remove('open');
        const r = btn.getBoundingClientRect();
        const left = clamp(Math.round(r.left), 8, Math.max(8, window.innerWidth - 304));
        const top = Math.round(r.bottom + 4);
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
        pop.classList.add('open');
        btn.classList.add('open');
        $('inpTopFontSearch').value = '';
        renderTopFontPopoverList('');
        const activeRow = $('topFontPreviewList').querySelector('.font-preview-item.active');
        if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
        $('inpTopFontSearch').focus();
      }
      $('btnTopFontPicker').addEventListener('click', (e) => { e.stopPropagation(); toggleTopFontPopover(); });
      $('inpTopFontSearch').addEventListener('input', (e) => renderTopFontPopoverList(e.target.value));
      $('btnTopDetectPcFonts').addEventListener('click', async () => {
        await detectAllPCFonts();
        if ($('topFontPopover').classList.contains('open')) renderTopFontPopoverList($('inpTopFontSearch').value);
      });
      document.addEventListener('mousedown', (e) => {
        const pop = $('topFontPopover');
        if (pop && pop.classList.contains('open') && !pop.contains(e.target) && !$('btnTopFontPicker').contains(e.target)) {
          toggleTopFontPopover(false);
        }
      });

      // Script Find & Replace (compact hidden-by-default bar)
      let scriptFindMatches = [];
      let scriptFindCursor = -1;

      function computeScriptFindMatches() {
        const ed = $('scriptUnifiedEditor');
        const query = ($('inpScriptFind') && $('inpScriptFind').value) || '';
        scriptFindMatches = [];
        if (!ed || !query) {
          scriptFindCursor = -1;
          if ($('lblScriptFindCount')) $('lblScriptFindCount').textContent = '0/0';
          return;
        }
        const hay = ed.value.toLowerCase();
        const needle = query.toLowerCase();
        let pos = 0;
        while ((pos = hay.indexOf(needle, pos)) !== -1) {
          scriptFindMatches.push({ start: pos, end: pos + query.length });
          pos += Math.max(1, needle.length);
        }
        if (scriptFindMatches.length === 0) {
          scriptFindCursor = -1;
          $('lblScriptFindCount').textContent = '0/0';
        } else {
          if (scriptFindCursor < 0 || scriptFindCursor >= scriptFindMatches.length) scriptFindCursor = 0;
          $('lblScriptFindCount').textContent = `${scriptFindCursor + 1}/${scriptFindMatches.length}`;
        }
      }

      function highlightScriptMatch(idx) {
        const ed = $('scriptUnifiedEditor');
        if (!ed || !scriptFindMatches.length) return;
        scriptFindCursor = ((idx % scriptFindMatches.length) + scriptFindMatches.length) % scriptFindMatches.length;
        const m = scriptFindMatches[scriptFindCursor];
        $('lblScriptFindCount').textContent = `${scriptFindCursor + 1}/${scriptFindMatches.length}`;
        ed.focus();
        ed.setSelectionRange(m.start, m.end);
        const lineIdx = ed.value.slice(0, m.start).split('\n').length - 1;
        state.activeLineIndex = clamp(lineIdx, 0, Math.max(0, state.scriptLines.length - 1));
        ed.scrollTop = Math.max(0, lineIdx * 22 - ed.clientHeight * 0.35);
        updateActiveScriptHeaderUI();
        updateScriptHighlightPosition();
      }

      function syncLinkedLayersAcrossAllPagesFromScript() {
        saveActivePageState();
        const activeIdx = state.activePageIndex;
        for (let pi = 0; pi < state.pages.length; pi++) {
          const pg = state.pages[pi];
          const targetLayers = pi === activeIdx ? state.layers : pg.layers;
          if (!Array.isArray(targetLayers)) continue;
          const prevBg = state.bgCanvas, prevImgData = state.bgImageData, prevW = state.imgWidth, prevH = state.imgHeight;
          if (pi !== activeIdx) {
            state.bgCanvas = pg.bgCanvas; state.bgImageData = pg.bgImageData; state.imgWidth = pg.imgWidth; state.imgHeight = pg.imgHeight;
          }
          targetLayers.forEach(l => {
            if (isWatermarkLayer(l) || l.lineIndex === null) return;
            const item = state.scriptLines[l.lineIndex];
            if (item && item.type === 'line' && l.text !== item.text) {
              l.text = item.text;
              computeLayerLayout(l, false);
            }
          });
          if (pi !== activeIdx) {
            state.bgCanvas = prevBg; state.bgImageData = prevImgData; state.imgWidth = prevW; state.imgHeight = prevH;
          }
        }
      }

      function toggleScriptFindBar(forceOpen = null) {
        const bar = $('scriptFindBar');
        if (!bar) return;
        const open = forceOpen !== null ? !!forceOpen : bar.hidden;
        bar.hidden = !open;
        $('btnToggleScriptFind').classList.toggle('active', open);
        if (open) {
          computeScriptFindMatches();
          $('inpScriptFind').focus();
          $('inpScriptFind').select();
        }
      }
      $('btnToggleScriptFind').addEventListener('click', () => toggleScriptFindBar());
      $('btnScriptFindClose').addEventListener('click', () => toggleScriptFindBar(false));
      $('inpScriptFind').addEventListener('input', () => {
        scriptFindCursor = 0;
        computeScriptFindMatches();
      });
      $('inpScriptFind').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); computeScriptFindMatches(); highlightScriptMatch(e.shiftKey ? scriptFindCursor - 1 : scriptFindCursor + 1); }
        else if (e.key === 'Escape') { e.preventDefault(); toggleScriptFindBar(false); }
      });
      $('inpScriptReplace').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); $('btnScriptReplaceOne').click(); }
        else if (e.key === 'Escape') { e.preventDefault(); toggleScriptFindBar(false); }
      });
      $('btnScriptFindPrev').addEventListener('click', () => { computeScriptFindMatches(); highlightScriptMatch(scriptFindCursor - 1); });
      $('btnScriptFindNext').addEventListener('click', () => { computeScriptFindMatches(); highlightScriptMatch(scriptFindCursor + 1); });
      $('btnScriptReplaceOne').addEventListener('click', () => {
        const ed = $('scriptUnifiedEditor');
        computeScriptFindMatches();
        if (!ed || !scriptFindMatches.length) { showToast('No hay coincidencias en el guion.', 'info'); return; }
        const m = scriptFindMatches[clamp(scriptFindCursor, 0, scriptFindMatches.length - 1)];
        const rep = $('inpScriptReplace').value;
        isSyncingScriptEditor = true;
        ed.value = ed.value.slice(0, m.start) + rep + ed.value.slice(m.end);
        syncScriptLinesFromEditorValue(ed.value);
        syncLinkedLayersAcrossAllPagesFromScript();
        isSyncingScriptEditor = false;
        pushHistory('Reemplazar en guion');
        syncAllUI(); render();
        computeScriptFindMatches();
        if (scriptFindMatches.length) highlightScriptMatch(scriptFindCursor);
      });
      $('btnScriptReplaceAll').addEventListener('click', () => {
        const ed = $('scriptUnifiedEditor');
        const q = $('inpScriptFind').value;
        if (!ed || !q) return;
        computeScriptFindMatches();
        const count = scriptFindMatches.length;
        if (!count) { showToast('No se encontraron coincidencias en el guion.', 'info'); return; }
        const rep = $('inpScriptReplace').value;
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        isSyncingScriptEditor = true;
        ed.value = ed.value.replace(new RegExp(escaped, 'gi'), () => rep);
        syncScriptLinesFromEditorValue(ed.value);
        syncLinkedLayersAcrossAllPagesFromScript();
        isSyncingScriptEditor = false;
        pushHistory(`Reemplazar todo (${count})`);
        syncAllUI(); render();
        computeScriptFindMatches();
        showToast(`${count} coincidencia${count === 1 ? '' : 's'} reemplazada${count === 1 ? '' : 's'} en el guion y capas.`, 'success');
      });

      function deleteSelectedLayerAction() {
        const targets = getSelectedLayers(); if (!targets.length) return;
        const delIds = new Set(targets.map(l => l.id));
        state.layers = state.layers.filter(l => !delIds.has(l.id));
        state.selectedLayerId = null;
        state.selectedLayerIds = [];
        pushHistory(targets.length > 1 ? `Eliminar ${targets.length} capas` : 'Eliminar capa');
        syncAllUI(); render();
      }

      // Typer Collapsible Disclosures (Forma de texto & Estilos)
      $('btnToggleShaper').addEventListener('click', () => {
        const open = $('btnToggleShaper').classList.toggle('open');
        $('shaperBody').classList.toggle('open', open);
      });
      $('btnToggleStylesDrawer').addEventListener('click', () => {
        const open = $('btnToggleStylesDrawer').classList.toggle('open');
        $('stylesGrid').classList.toggle('collapsed-body', !open);
      });

      // History drawer & Layers footer shortcuts
      $('btnHistUndo').addEventListener('click', () => restoreHistory(state.historyIndex - 1));
      $('btnHistRedo').addEventListener('click', () => restoreHistory(state.historyIndex + 1));
      $('btnLayersFooterDel').addEventListener('click', deleteSelectedLayerAction);

      // Warp, Transform & Perspective
      $('selWarpType').addEventListener('change', (e) => {
        const t = e.target.value, target = getEditableStyleTarget();
        target.warp.type = t; if (t !== 'none' && Math.abs(target.warp.bend || 0) < 5) target.warp.bend = 25;
        state.toolStyle.warp = { ...target.warp };
        const sel = getSelectedLayer(); if (sel) { rebuildLayerRenderCache(sel); pushHistory(`Deformar: ${t}`); }
        syncToolbarUI(); renderLayersUI(); render();
      });
      function bindSliderWithNumber(rngId, inpId, minV, maxV, defV, onApply, label) {
        const rng = $(rngId), inp = $(inpId);
        if (rng) {
          rng.addEventListener('input', (e) => onApply(clamp(Number(e.target.value), minV, maxV)));
          rng.addEventListener('dblclick', () => onApply(defV, `Restablecer ${label}`));
        }
        if (inp) {
          inp.addEventListener('input', (e) => {
            const raw = e.target.value;
            if (raw === '' || raw === '-') return;
            const n = Number(raw);
            if (isFinite(n)) onApply(clamp(n, minV, maxV));
          });
          inp.addEventListener('change', (e) => {
            const n = Number(e.target.value);
            const finalV = isFinite(n) ? clamp(n, minV, maxV) : defV;
            inp.value = finalV;
            onApply(finalV, label);
          });
        }
      }
      bindSliderWithNumber('rngWarpBend', 'inpWarpBend', -100, 100, 0, (v, lbl) => updateWarpProp('bend', v, lbl || null), 'Curvatura');
      bindSliderWithNumber('rngWarpDistH', 'inpWarpDistH', -100, 100, 0, (v, lbl) => updateWarpProp('distH', v, lbl || null), 'Dist. H');
      bindSliderWithNumber('rngWarpDistV', 'inpWarpDistV', -100, 100, 0, (v, lbl) => updateWarpProp('distV', v, lbl || null), 'Dist. V');
      const SFX_LETTER_PRESETS = {
        none:        { label: 'Normal',     intensity: 0,  taper: 0,   followCurve: true },
        cascadeDown: { label: 'Caída ↘',    intensity: 10, taper: -20, followCurve: true },
        cascadeUp:   { label: 'Subida ↗',   intensity: 10, taper: 18,  followCurve: true },
        arcUp:       { label: 'Arco ↑',     intensity: 10, taper: 0,   followCurve: true },
        arcDown:     { label: 'Arco ↓',     intensity: 10, taper: 0,   followCurve: true },
        jitter:      { label: 'Temblor',    intensity: 10, taper: 0,   followCurve: true },
        bounce:      { label: 'Rebote',     intensity: 10, taper: 0,   followCurve: true },
        impact:      { label: 'Impacto',    intensity: 10, taper: 0,   followCurve: true },
        waveEcho:    { label: 'Onda / Eco', intensity: 10, taper: -20, followCurve: true },
        bulge:       { label: 'Abombado',   intensity: 10, taper: 0,   followCurve: true }
      };

      function updateSfxProp(prop, val, historyLabel = null) {
        if (!state.toolStyle.sfx) state.toolStyle.sfx = makeDefaultSfx();
        state.toolStyle.sfx[prop] = val;
        const sel = getSelectedTextLayer();
        if (sel) {
          if (!sel.style.sfx) sel.style.sfx = makeDefaultSfx();
          sel.style.sfx[prop] = val;
          rebuildLayerRenderCache(sel);
          if (historyLabel) pushHistory(historyLabel);
        }
        syncToolbarUI(); render();
      }

      function applySfxLetterPreset(key) {
        const preset = SFX_LETTER_PRESETS[key];
        if (!preset) return;
        const freshSfx = makeDefaultSfx({
          preset: key,
          intensity: preset.intensity,
          taper: preset.taper,
          followCurve: preset.followCurve
        });
        state.toolStyle.sfx = { ...freshSfx };
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.style.sfx = { ...freshSfx };
          sel.style.warp = makeDefaultWarp();
          if (key === 'none' && sel.transform) {
            sel.transform.rotation = 0; sel.transform.skewX = 0; sel.transform.skewY = 0;
          }
          rebuildLayerRenderCache(sel);
          pushHistory(`SFX: ${preset.label}`);
        }
        syncToolbarUI(); renderLayersUI(); render();
      }

      function separateSelectedSfxLetters() {
        const sel = getSelectedTextLayer();
        if (!sel || !sel.layout) {
          showToast('Selecciona una capa de texto/SFX para separar sus letras.', 'info');
          return;
        }
        const probe = document.createElement('canvas').getContext('2d');
        const glyphs = computeSfxGlyphsForLayer(sel, probe).filter(gl => gl.ch && gl.ch.trim().length > 0);
        if (glyphs.length <= 1) {
          showToast('La capa necesita al menos 2 letras para separarse.', 'info');
          return;
        }
        const ox = sel.offsetX || 0, oy = sel.offsetY || 0;
        const tr = sel.transform || makeDefaultTransform();
        const layerRotRad = ((tr.rotation || 0) * Math.PI) / 180;
        const cosR = Math.cos(layerRotRad), sinR = Math.sin(layerRotRad);
        const cx = sel.layout.bbox.x + sel.layout.bbox.w / 2;
        const cy = sel.layout.bbox.y + sel.layout.bbox.h / 2;
        const srcIdx = state.layers.findIndex(l => l.id === sel.id);

        const createdIds = [];
        const newLayers = glyphs.map(gl => {
          const dx = gl.x - cx, dy = gl.y - cy;
          const worldX = cx + ox + (dx * cosR - dy * sinR);
          const worldY = cy + oy + (dx * sinR + dy * cosR);
          const st = cloneStyle(sel.style);
          st.autoFit = false;
          st.fontSize = Math.round(gl.fontSize * 10) / 10;
          st.sfx = makeDefaultSfx();
          st.warp = makeDefaultWarp();
          const lyr = {
            id: uid('layer'),
            lineIndex: null,
            text: gl.ch,
            mode: 'floating',
            seedX: worldX,
            seedY: worldY,
            ocrBox: null,
            manualWidth: null,
            manualHeight: null,
            x: worldX - gl.w / 2,
            y: worldY - gl.h / 2,
            w: Math.max(16, gl.w),
            h: Math.max(16, gl.h),
            offsetX: 0,
            offsetY: 0,
            visible: true,
            locked: false,
            perspectiveEnabled: false,
            quad: null,
            maskStrokes: [],
            transform: makeDefaultTransform({
              rotation: Math.round(((tr.rotation || 0) + (gl.rotDeg || 0)) * 10) / 10,
              skewX: tr.skewX || 0,
              skewY: tr.skewY || 0,
              scaleX: tr.scaleX || 100,
              scaleY: tr.scaleY || 100
            }),
            style: st,
            geometry: null,
            layout: null,
            renderCache: null
          };
          computeLayerLayout(lyr, false);
          createdIds.push(lyr.id);
          return lyr;
        });

        if (srcIdx >= 0) state.layers.splice(srcIdx, 1, ...newLayers);
        else state.layers.push(...newLayers);
        state.selectedLayerIds = createdIds;
        state.selectedLayerId = createdIds[0] || null;
        pushHistory(`Separar letras SFX (${newLayers.length})`);
        syncAllUI(); render();
        showToast(`SFX separado en ${newLayers.length} capas editables: ahora puedes mover, rotar o escalar cada letra.`, 'success');
      }

      bindSliderWithNumber('rngSfxIntensity', 'inpSfxIntensity', 0, 100, 10, (v, lbl) => updateSfxProp('intensity', v, lbl || null), 'Intensidad SFX');
      bindSliderWithNumber('rngSfxTaper', 'inpSfxTaper', -65, 65, 0, (v, lbl) => updateSfxProp('taper', v, lbl || null), 'Escala final SFX');
      if ($('btnSfxFollowCurve')) {
        $('btnSfxFollowCurve').addEventListener('click', () => {
          const sel = getSelectedTextLayer();
          const cur = (sel && sel.style && sel.style.sfx) ? sel.style.sfx.followCurve !== false : (state.toolStyle.sfx?.followCurve !== false);
          updateSfxProp('followCurve', !cur, 'Alternar giro de letras SFX');
        });
      }
      if ($('btnSeparateSfxLetters')) {
        $('btnSeparateSfxLetters').addEventListener('click', separateSelectedSfxLetters);
      }

      document.querySelectorAll('.sfx-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => applySfxLetterPreset(btn.dataset.sfxPreset));
      });

      $('btnResetWarp').addEventListener('click', () => {
        applySfxLetterPreset('none');
      });
      bindSliderWithNumber('rngRotation', 'inpRotation', -180, 180, 0, (v, lbl) => updateTransformProp('rotation', v, lbl || null), 'Rotación');
      bindSliderWithNumber('rngSkewX', 'inpSkewX', -45, 45, 0, (v, lbl) => updateTransformProp('skewX', v, lbl || null), 'Sesgo X');
      bindSliderWithNumber('rngSkewY', 'inpSkewY', -45, 45, 0, (v, lbl) => updateTransformProp('skewY', v, lbl || null), 'Sesgo Y');
      bindSliderWithNumber('rngScaleX', 'inpScaleX', 35, 200, 100, (v, lbl) => updateTransformProp('scaleX', v, lbl || null), 'Escala X');
      bindSliderWithNumber('rngScaleY', 'inpScaleY', 35, 200, 100, (v, lbl) => updateTransformProp('scaleY', v, lbl || null), 'Escala Y');
      $('btnResetTransform').addEventListener('click', () => { const sel = getSelectedLayer(); if (sel) { sel.transform = makeDefaultTransform(); pushHistory('Resetear transformación'); syncToolbarUI(); render(); } });

      $('btnTogglePerspQuad').addEventListener('click', () => {
        const sel = getSelectedLayer(); if (!sel) { showToast('Selecciona primero una capa.', 'warn'); return; }
        sel.perspectiveEnabled = !sel.perspectiveEnabled;
        if (sel.perspectiveEnabled) {
          sel.mode = 'perspective';
          if (!sel.quad) {
            const ox = sel.offsetX || 0, oy = sel.offsetY || 0, b = sel.layout.bbox;
            sel.quad = [{ x: b.x + ox, y: b.y + oy }, { x: b.x + b.w + ox, y: b.y + oy }, { x: b.x + b.w + ox, y: b.y + b.h + oy }, { x: b.x + ox, y: b.y + b.h + oy }];
            sel.offsetX = 0; sel.offsetY = 0;
          }
          computeLayerLayout(sel, false); pushHistory('Perspectiva 4 pts');
        } else { sel.mode = 'floating'; computeLayerLayout(sel, false); pushHistory('Desactivar perspectiva'); }
        syncAllUI(); render();
      });

      $('btnAutoDetectPersp').addEventListener('click', () => {
        const sel = getSelectedLayer();
        if (!sel) { state.textMode = 'perspective'; state.pasteMode = true; syncAllUI(); showToast('Haz clic dentro del celular o cartel.', 'info'); return; }
        const c = getLayerCenter(sel);
        sel.mode = 'perspective'; sel.perspectiveEnabled = true; sel.seedX = c.x; sel.seedY = c.y; sel.offsetX = 0; sel.offsetY = 0;
        computeLayerLayout(sel, true); pushHistory('Auto-perspectiva'); syncAllUI(); render();
        showToast('Perspectiva 4 pts recalculada sobre la superficie.', 'success');
      });

      // Typer navigation, Page Breaks & Raw Script parsing
      $('btnPasteMode').addEventListener('click', () => { state.pasteMode = !state.pasteMode; if (state.pasteMode) state.activeTool = 'text'; updateCanvasCursorForTool(); syncToolbarUI(); });
      $('btnRealignSelected').addEventListener('click', () => {
        const sel = getSelectedTextLayer();
        if (sel) {
          sel.seedX += (sel.offsetX || 0);
          sel.seedY += (sel.offsetY || 0);
          sel.offsetX = 0;
          sel.offsetY = 0;
          computeLayerLayout(sel, true);
          pushHistory('Re-centrar globo');
          syncAllUI();
          render();
          showToast('Globo recentrado ópticamente.', 'success');
        } else if (state.layers.some(l => !isWatermarkLayer(l))) {
          state.layers.forEach(l => {
            if (!isWatermarkLayer(l)) {
              l.seedX += (l.offsetX || 0);
              l.seedY += (l.offsetY || 0);
              l.offsetX = 0;
              l.offsetY = 0;
              computeLayerLayout(l, true);
            }
          });
          pushHistory('Re-centrar todo');
          syncAllUI();
          render();
          showToast('Capas recentradas ópticamente.', 'success');
        }
      });

      $('btnPrevLine').addEventListener('click', () => {
        for (let i = state.activeLineIndex - 1; i >= 0; i--) {
          if (state.scriptLines[i].type === 'line') { state.activeLineIndex = i; syncAllUI(); render(); return; }
        }
      });
      $('btnNextLine').addEventListener('click', () => { advanceToNextDialogueLine(); syncAllUI(); render(); });
      $('btnPlaceCurrentOcr').addEventListener('click', () => placeLineAtItsOcr(state.activeLineIndex));
      $('btnAutoPlaceAll').addEventListener('click', () => {
        relinkScriptLinesToLoadedPages();
        const hasForPage = state.scriptLines.some(l => l.type === 'line' && l.ocrBox && (l.pageIndex === undefined || l.pageIndex === state.activePageIndex));
        if (!hasForPage) { $('jsonModal').classList.add('open'); $('jsonPasteArea').focus(); return; }
        autoPlaceAllFromOcr(false);
      });

      $('btnInsertPageBreak').addEventListener('click', () => {
        const nextNum = state.scriptLines.filter(l => l.type === 'page').length + 1;
        state.scriptLines.push({ id: uid('line'), type: 'page', pageNumber: nextNum, pageIndex: nextNum - 1, text: `Page ${nextNum}`, rawText: `Page ${nextNum}`, ocrBox: null });
        syncAllUI();
        showToast(`Etiqueta "Page ${nextNum}" añadida al guion.`, 'info');
      });

      $('btnAddScriptLine').addEventListener('click', () => {
        state.scriptLines.push({ id: uid('line'), type: 'line', pageIndex: state.activePageIndex, rawText: `Nueva línea`, text: `Nueva línea`, ocrBox: null, styleId: state.activeStyleId, prefix: '' });
        state.activeLineIndex = state.scriptLines.length - 1;
        syncAllUI();
      });

      function closePasteScriptModal() { $('pasteScriptModal').classList.remove('open'); }
      $('btnClosePasteScriptModal').addEventListener('click', closePasteScriptModal);
      $('btnCancelPasteScriptModal').addEventListener('click', closePasteScriptModal);
      $('pasteScriptModal').addEventListener('click', (e) => { if (e.target === $('pasteScriptModal')) closePasteScriptModal(); });
      $('btnConfirmPasteScript').addEventListener('click', () => {
        const txt = $('pasteScriptTextarea').value || '';
        if (!txt.trim()) { showToast('Pega al menos una línea de texto.', 'warn'); return; }
        if ($('chkReplaceExistingScript').checked) {
          state.scriptLines = [];
          state.activeLineIndex = 0;
          insertMultiLineScriptAt(-1, txt, false);
        } else {
          insertMultiLineScriptAt(state.scriptLines.length - 1, txt, false);
        }
        closePasteScriptModal();
      });
      $('btnPasteScriptBulk').addEventListener('click', async () => {
        let clip = '';
        try { clip = (await navigator.clipboard.readText()) || ''; } catch (_) {}
        $('pasteScriptTextarea').value = clip;
        $('chkReplaceExistingScript').checked = false;
        $('pasteScriptModal').classList.add('open');
        setTimeout(() => { $('pasteScriptTextarea').focus(); }, 20);
      });

      // Multi-Page, RAWs & Watermark controls
      async function loadImageFileToCanvas(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            const off = document.createElement('canvas'); off.width = img.naturalWidth; off.height = img.naturalHeight;
            off.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(url);
            resolve({ canvas: off, width: img.naturalWidth, height: img.naturalHeight, name: file.name });
          };
          img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagen inválida')); };
          img.src = url;
        });
      }

      $('btnLoadImage').addEventListener('click', () => $('fileImageInput').click());
      $('btnAddPagesInPanel').addEventListener('click', () => $('fileImageInput').click());
      $('fileImageInput').addEventListener('change', async (e) => {
        const files = [...(e.target.files || [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        if (!files.length) return;
        try {
          const loaded = [];
          for (const f of files) {
            const item = await loadImageFileToCanvas(f);
            item.sourceBlob = f;
            loaded.push(item);
          }
          const startIdx = state.pages.length;
          loaded.forEach(item => {
            state.pages.push({
              id: uid('page'), name: item.name, imgWidth: item.width, imgHeight: item.height,
              bgCanvas: item.canvas, bgImageData: item.canvas.getContext('2d').getImageData(0, 0, item.width, item.height),
              rawCanvas: null, _sourceBgBlob: item.sourceBlob || null, _sourceRawBlob: null,
              layers: [], history: [], historyIndex: -1
            });
          });
          relinkScriptLinesToLoadedPages();
          switchToPage(startIdx);
          if (state.pendingProjectPages && state.pendingProjectPages.length) {
            await applyPendingProjectToLoadedPages(false);
          } else if (state.pendingAutoPlaceOcr) {
            state.pendingAutoPlaceOcr = false;
            autoPlaceAllFromOcr(true);
            showToast(`${loaded.length} ${loaded.length === 1 ? 'página cargada' : 'páginas cargadas'} y coordenadas OCR aplicadas.`, 'success');
          } else {
            showToast(`${loaded.length} ${loaded.length === 1 ? 'página cargada' : 'páginas cargadas'} en el capítulo.`, 'success');
          }
          scheduleSessionAutoSave(800);
        } catch (_) { showToast('No se pudo cargar alguna imagen.', 'error'); }
        e.target.value = '';
      });

      $('btnLoadRaws').addEventListener('click', () => $('fileRawInput').click());
      $('btnAttachRawCurrent').addEventListener('click', () => $('fileRawInput').click());
      $('fileRawInput').addEventListener('change', async (e) => {
        const files = [...(e.target.files || [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        if (!files.length) return;
        try {
          if (files.length === 1) {
            const loaded = await loadImageFileToCanvas(files[0]);
            state.rawCanvas = loaded.canvas;
            if (state.pages[state.activePageIndex]) {
              state.pages[state.activePageIndex].rawCanvas = loaded.canvas;
              state.pages[state.activePageIndex]._sourceRawBlob = files[0];
              state.pages[state.activePageIndex]._cachedRawBlob = null;
            }
            state.showRawOverlay = true;
            showToast(`RAW "${files[0].name}" enlazado a la página actual (pulsa R para alternar).`, 'success');
          } else {
            const stemOf = (n) => String(n || '').replace(/\.[^.]+$/, '').toLowerCase().trim();
            const numOf = (n) => extractPageNumberFromFilename(n);
            let matched = 0;
            for (let pi = 0; pi < state.pages.length; pi++) {
              const pName = state.pages[pi].name;
              const pick = files.find(f => stemOf(f.name) === stemOf(pName)) ||
                (numOf(pName) !== null ? files.find(f => numOf(f.name) === numOf(pName)) : null) ||
                files[pi];
              if (!pick) continue;
              const loaded = await loadImageFileToCanvas(pick);
              state.pages[pi].rawCanvas = loaded.canvas;
              state.pages[pi]._sourceRawBlob = pick;
              state.pages[pi]._cachedRawBlob = null;
              matched++;
            }
            state.rawCanvas = state.pages[state.activePageIndex] ? state.pages[state.activePageIndex].rawCanvas : null;
            state.showRawOverlay = true;
            showToast(`${matched} RAWs emparejados automáticamente por nombre/número de página.`, 'success');
          }
          syncAllUI(); render();
          scheduleSessionAutoSave(800);
        } catch (_) { showToast('Error al cargar RAWs.', 'error'); }
        e.target.value = '';
      });

      function toggleRawOverlay() {
        if (!state.rawCanvas) {
          showToast('Esta página aún no tiene RAW cargado. Pulsa "Raws" arriba para añadirlo.', 'warn');
          return;
        }
        state.showRawOverlay = !state.showRawOverlay;
        syncToolbarUI(); render();
      }
      $('btnRawQuickToggle').addEventListener('click', toggleRawOverlay);
      $('btnToggleRawPanel').addEventListener('click', toggleRawOverlay);
      $('rngRawOpacity').addEventListener('input', (e) => { state.rawOpacity = Number(e.target.value); $('lblRawOpacity').textContent = `${state.rawOpacity}%`; render(); });

      $('btnPrevPage').addEventListener('click', () => switchToPage(state.activePageIndex - 1));
      $('btnNextPage').addEventListener('click', () => switchToPage(state.activePageIndex + 1));

      // Dual Movable Watermark Controls (Banner izquierda + Logo/Nombre)
      async function readWatermarkImageFile(file, kind) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = String(reader.result || '');
            const imgEl = new Image();
            imgEl.onload = () => resolve({
              id: uid('wm'),
              name: file.name.replace(/\.[^.]+$/, ''),
              kind,
              scale: kind === 'banner' ? 45 : 25,
              opacity: 90,
              blend: 'source-over',
              dataUrl,
              imgEl,
              naturalW: imgEl.naturalWidth || 200,
              naturalH: imgEl.naturalHeight || 200
            });
            imgEl.onerror = () => reject(new Error('Imagen PNG inválida'));
            imgEl.src = dataUrl;
          };
          reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
          reader.readAsDataURL(file);
        });
      }

      $('btnStampBothCurrent').addEventListener('click', () => {
        const count = stampSelectedWatermarksOnPage(null, { selectLast: true });
        if (!count) { showToast('Sube primero al menos un PNG de Banner o Logo.', 'warn'); return; }
        pushHistory('Colocar Banner + Logo');
        syncAllUI(); render();
        showToast('Banner y Logo movibles colocados en esta página.', 'success');
      });

      $('btnStampBothAllPages').addEventListener('click', () => {
        saveActivePageState();
        let total = 0;
        state.pages.forEach((pg, idx) => {
          const cnt = stampSelectedWatermarksOnPage(pg, { selectLast: false });
          if (idx === state.activePageIndex) state.layers = pg.layers;
          if (cnt) total++;
        });
        pushHistory(`Marcas en ${total} págs.`);
        syncAllUI(); render();
        showToast(`Banner y Logo movibles aplicados en ${total} ${total === 1 ? 'página' : 'páginas'}.`, 'success');
      });

      $('chkAutoStampWmOnOcr').addEventListener('change', (e) => {
        state.wmLibrary.autoStampOnOcr = e.target.checked;
        saveWatermarkLibraryToStorage();
      });

      $('selBannerSide').addEventListener('change', (e) => {
        state.wmLibrary.bannerSide = e.target.value === 'right' ? 'right' : 'left';
        saveWatermarkLibraryToStorage();
        const bLayer = state.layers.find(l => isWatermarkLayer(l) && l.wmKind === 'banner');
        if (bLayer) {
          bLayer.offsetX = 0;
          bLayer.x = state.wmLibrary.bannerSide === 'right' ? Math.max(0, state.imgWidth - bLayer.w) : 0;
          pushHistory(`Banner al borde ${state.wmLibrary.bannerSide === 'right' ? 'derecho' : 'izquierdo'}`);
          render();
        }
      });

      $('btnUploadBanners').addEventListener('click', () => $('fileBannerImgs').click());
      $('btnUploadLogos').addEventListener('click', () => $('fileLogoImgs').click());

      async function handleUploadWmFiles(files, kind) {
        let added = 0, lastAsset = null;
        for (const f of [...(files || [])]) {
          try {
            const asset = await readWatermarkImageFile(f, kind);
            if (kind === 'banner') { state.wmLibrary.banners.push(asset); state.wmLibrary.activeBannerId = asset.id; }
            else { state.wmLibrary.logos.push(asset); state.wmLibrary.activeLogoId = asset.id; }
            lastAsset = asset; added++;
          } catch (_) {}
        }
        if (added && lastAsset) {
          saveWatermarkLibraryToStorage();
          const placed = createOrUpdateWatermarkLayerOnList(state.layers, state.imgWidth, state.imgHeight, lastAsset, { replaceSameKind: true });
          if (placed) setSingleSelectedLayer(placed.id);
          pushHistory(`Subir ${kind === 'banner' ? 'Banner' : 'Logo'}`);
          syncAllUI(); render();
          showToast(`${added} PNG ${kind === 'banner' ? 'de Banner' : 'de Logo'} listo y colocado en el lienzo.`, 'success');
        }
      }
      $('fileBannerImgs').addEventListener('change', async (e) => { await handleUploadWmFiles(e.target.files, 'banner'); e.target.value = ''; });
      $('fileLogoImgs').addEventListener('change', async (e) => { await handleUploadWmFiles(e.target.files, 'logo'); e.target.value = ''; });

      // Selected Watermark live controls
      $('rngSelWmOpacity').addEventListener('input', (e) => {
        const sel = getSelectedLayer();
        if (!isWatermarkLayer(sel)) return;
        sel.wmOpacity = Number(e.target.value);
        $('lblSelWmOpacity').textContent = `${sel.wmOpacity}%`;
        renderLayersUI(); render();
      });
      $('rngSelWmScale').addEventListener('input', (e) => {
        const sel = getSelectedLayer();
        if (!isWatermarkLayer(sel)) return;
        const asset = getWmAssetById(sel.assetId, sel.wmKind);
        const sc = clamp(Number(e.target.value) || 45, 5, 300);
        const natW = (asset && asset.naturalW) || sel.w, natH = (asset && asset.naturalH) || sel.h;
        const maxWmDim = Math.max(state.imgWidth * 3, state.imgHeight * 3, 2400);
        const nextW = clamp(Math.round(natW * sc / 100), 24, maxWmDim);
        const nextH = clamp(Math.round(natH * sc / 100), 24, maxWmDim);
        sel.x = Math.round(sel.x - (nextW - sel.w) / 2);
        sel.y = Math.round(sel.y - (nextH - sel.h) / 2);
        sel.w = nextW; sel.h = nextH; sel.wmScale = sc;
        commitWatermarkPosition(sel);
        $('lblSelWmScale').textContent = `${sc}%`;
        syncToolbarUI();
        render();
      });
      $('selSelWmBlend').addEventListener('change', (e) => {
        const sel = getSelectedLayer();
        if (!isWatermarkLayer(sel)) return;
        sel.wmBlend = e.target.value; render();
      });

      function alignWatermarkTarget(dir) {
        let target = getSelectedLayer();
        if (!isWatermarkLayer(target)) {
          target = state.layers.find(l => isWatermarkLayer(l) && l.visible) || null;
          if (target) setSingleSelectedLayer(target.id);
        }
        if (!target) { showToast('Primero pega un Banner o Logo en la página.', 'warn'); return; }
        const rot = (target.transform && target.transform.rotation) || 0;
        const { bw, bh } = getRotatedBoxSize(target.w, target.h, rot);
        let cx = target.x + (target.offsetX || 0) + target.w / 2;
        let cy = target.y + (target.offsetY || 0) + target.h / 2;
        const labels = {
          left: 'borde izquierdo', center: 'centro horizontal', right: 'borde derecho',
          top: 'borde superior', middle: 'centro vertical', bottom: 'borde inferior'
        };
        if (dir === 'left') {
          cx = bw / 2;
          if (target.wmKind === 'banner') { state.wmLibrary.bannerSide = 'left'; saveWatermarkLibraryToStorage(); }
        } else if (dir === 'center') {
          cx = state.imgWidth / 2;
        } else if (dir === 'right') {
          cx = state.imgWidth - bw / 2;
          if (target.wmKind === 'banner') { state.wmLibrary.bannerSide = 'right'; saveWatermarkLibraryToStorage(); }
        } else if (dir === 'top') {
          cy = bh / 2;
        } else if (dir === 'middle') {
          cy = state.imgHeight / 2;
        } else if (dir === 'bottom') {
          cy = state.imgHeight - bh / 2;
        }
        target.x = Math.round(cx - target.w / 2);
        target.y = Math.round(cy - target.h / 2);
        target.offsetX = 0;
        target.offsetY = 0;
        pushHistory(`Alinear marca (${labels[dir] || dir})`);
        syncAllUI();
        render();
        showToast(`Marca alineada al ${labels[dir] || dir}.`, 'success');
      }

      $('btnSelWmSnapLeft').addEventListener('click', () => alignWatermarkTarget('left'));
      $('btnSelWmSnapCenter').addEventListener('click', () => alignWatermarkTarget('center'));
      $('btnSelWmSnapRight').addEventListener('click', () => alignWatermarkTarget('right'));
      $('btnSelWmSnapTop').addEventListener('click', () => alignWatermarkTarget('top'));
      $('btnSelWmSnapMiddle').addEventListener('click', () => alignWatermarkTarget('middle'));
      $('btnSelWmSnapBottom').addEventListener('click', () => alignWatermarkTarget('bottom'));

      $('btnStudioWmLeft').addEventListener('click', () => alignWatermarkTarget('left'));
      $('btnStudioWmCenter').addEventListener('click', () => alignWatermarkTarget('center'));
      $('btnStudioWmRight').addEventListener('click', () => alignWatermarkTarget('right'));
      $('btnStudioWmTop').addEventListener('click', () => alignWatermarkTarget('top'));
      $('btnStudioWmMiddle').addEventListener('click', () => alignWatermarkTarget('middle'));
      $('btnStudioWmBottom').addEventListener('click', () => alignWatermarkTarget('bottom'));

      $('btnCopyWmPosAllPages').addEventListener('click', () => {
        const srcWms = state.layers.filter(l => isWatermarkLayer(l));
        if (!srcWms.length) { showToast('No hay marcas en esta página para copiar.', 'warn'); return; }
        if (state.pages.length <= 1) { showToast('Solo hay 1 página abierta.', 'info'); return; }
        saveActivePageState();
        const srcW = Math.max(1, state.imgWidth), srcH = Math.max(1, state.imgHeight);
        let updatedPages = 0;
        state.pages.forEach((pg, idx) => {
          if (idx === state.activePageIndex) return;
          const dstW = pg.imgWidth || srcW, dstH = pg.imgHeight || srcH;
          const nonWm = (pg.layers || []).filter(l => !isWatermarkLayer(l));
          const clonedWms = srcWms.map(sw => {
            const effX = sw.x + (sw.offsetX || 0);
            const effY = sw.y + (sw.offsetY || 0);
            const rot = (sw.transform && sw.transform.rotation) || 0;
            const { bw, bh } = getRotatedBoxSize(sw.w, sw.h, rot);
            const cx = effX + sw.w / 2;
            const cy = effY + sw.h / 2;
            const bLeft = cx - bw / 2, bRight = cx + bw / 2;
            const bTop = cy - bh / 2, bBottom = cy + bh / 2;
            let dstCx, dstCy;
            if (dstW === srcW) {
              dstCx = cx;
            } else if (Math.abs(bLeft) <= 1.5) {
              dstCx = bw / 2;
            } else if (Math.abs(bRight - srcW) <= 1.5) {
              dstCx = dstW - bw / 2;
            } else if (Math.abs(cx - srcW / 2) <= 1.5) {
              dstCx = dstW / 2;
            } else {
              dstCx = (cx / srcW) * dstW;
            }
            if (dstH === srcH) {
              dstCy = cy;
            } else if (Math.abs(bTop) <= 1.5) {
              dstCy = bh / 2;
            } else if (Math.abs(bBottom - srcH) <= 1.5) {
              dstCy = dstH - bh / 2;
            } else if (Math.abs(cy - srcH / 2) <= 1.5) {
              dstCy = dstH / 2;
            } else {
              dstCy = (cy / srcH) * dstH;
            }
            const copy = {
              ...sw,
              id: uid('wmLayer'),
              x: Math.round(dstCx - sw.w / 2),
              y: Math.round(dstCy - sw.h / 2),
              offsetX: 0, offsetY: 0,
              transform: makeDefaultTransform(sw.transform || {}),
              style: cloneStyle(sw.style),
              geometry: null, layout: null, renderCache: null
            };
            return copy;
          });
          pg.layers = [...nonWm, ...clonedWms];
          updatedPages++;
        });
        scheduleSessionAutoSave(600);
        showToast(`Posición exacta aplicada en ${updatedPages} página(s) más.`, 'success');
      });

      // Import / Export Watermarks JSON (100% compatible with Zumi_Typer_Photopea.html!)
      $('btnExportWmJson').addEventListener('click', async () => {
        const all = [...state.wmLibrary.banners, ...state.wmLibrary.logos];
        if (!all.length) { showToast('No hay marcas cargadas para exportar.', 'warn'); return; }
        const payload = {
          format: 'zumi-typer-watermarks', version: 1,
          activeBannerId: state.wmLibrary.activeBannerId, activeLogoId: state.wmLibrary.activeLogoId,
          bannerSide: state.wmLibrary.bannerSide,
          items: all.map(a => ({ id: a.id, name: a.name, kind: a.kind, scale: a.scale, mime: 'image/png', data: a.dataUrl.replace(/^data:[^;]+;base64,/, '') }))
        };
        const dl = await downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'Mis_Marcas_de_Agua.json');
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Exportadas ${all.length} marcas de agua.`, 'success');
        }
      });
      $('btnImportWmJson').addEventListener('click', () => $('fileWmJsonImport').click());
      $('fileWmJsonImport').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const raw = JSON.parse((await f.text()).replace(/^\uFEFF/, ''));
          const items = Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw) ? raw : []);
          if (!items.length) throw new Error('El JSON no contiene marcas válidas.');
          let count = 0;
          for (const it of items) {
            if (!it.data || !['banner', 'logo'].includes(it.kind)) continue;
            const mime = it.mime || 'image/png';
            const dataUrl = it.data.startsWith('data:') ? it.data : `data:${mime};base64,${it.data}`;
            const imgEl = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
            const asset = {
              id: String(it.id || uid('wm')), name: String(it.name || 'Marca'), kind: it.kind,
              scale: Number(it.scale) || (it.kind === 'banner' ? 45 : 25), opacity: 90, blend: 'source-over',
              dataUrl, imgEl, naturalW: imgEl.naturalWidth || 200, naturalH: imgEl.naturalHeight || 200
            };
            const list = it.kind === 'banner' ? state.wmLibrary.banners : state.wmLibrary.logos;
            const idx = list.findIndex(x => x.id === asset.id);
            if (idx >= 0) list[idx] = asset; else list.push(asset);
            count++;
          }
          if (raw.activeBannerId) state.wmLibrary.activeBannerId = raw.activeBannerId;
          if (raw.activeLogoId) state.wmLibrary.activeLogoId = raw.activeLogoId;
          saveWatermarkLibraryToStorage();
          syncAllUI(); render();
          showToast(`${count} marcas de agua importadas (Banner + Logo).`, 'success');
        } catch (err) { showToast(err.message || 'Error al importar marcas.', 'error'); }
        e.target.value = '';
      });

      // Style Folders, Prefixes & Import/Export (.ASL / .JSON / .TPL)
      $('btnNewStyleFolder').addEventListener('click', () => { $('inpNewFolderName').value = ''; $('folderModal').classList.add('open'); $('inpNewFolderName').focus(); });
      const closeFolderModal = () => $('folderModal').classList.remove('open');
      $('btnCloseFolderModal').addEventListener('click', closeFolderModal);
      $('btnCancelFolderModal').addEventListener('click', closeFolderModal);
      $('btnConfirmNewFolder').addEventListener('click', () => {
        const name = $('inpNewFolderName').value.trim(); if (!name) return;
        ensureFolder(name); saveStylesToStorage(); closeFolderModal(); renderStylesUI();
        showToast(`Carpeta "${name}" creada.`, 'success');
      });

      function openStyleEditorModal(existingStyle = null) {
        state.editingStyleId = existingStyle ? existingStyle.id : null;
        const base = cloneStyle(existingStyle || getEditableStyleTarget());
        $('lblStyleModalTitle').textContent = existingStyle ? `Editar estilo: ${existingStyle.name}` : 'Crear estilo de texto';
        $('inpNewStyleName').value = existingStyle ? existingStyle.name : '';
        const prefs = Array.isArray(base.prefixes) && base.prefixes.length ? base.prefixes.join(', ') : (base.prefix || '');
        $('inpNewStylePrefix').value = existingStyle ? prefs : '';

        const selF = $('selNewStyleFolder'); selF.innerHTML = '';
        if (state.styleFolders.length === 0) {
          const o = document.createElement('option'); o.value = '__new_default__'; o.textContent = 'Mis estilos (nueva carpeta)'; selF.appendChild(o);
          selF.value = '__new_default__';
        } else {
          state.styleFolders.forEach(f => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name; selF.appendChild(o); });
          const fallbackFolder = state.activeStyleFolderId || state.styleFolders[0].id;
          selF.value = state.styleFolders.some(f => f.id === base.folderId) ? base.folderId : fallbackFolder;
        }

        syncStyleModalFontSelect(base.fontFamily);

        $('selEditStyleMode').value = ['bubble','floating','narration','perspective'].includes(base.mode) ? base.mode : 'bubble';
        $('inpEditStyleSize').value = Math.round(base.fontSize || 28);
        $('inpEditStyleLH').value = Number(base.lineHeight || 1.16).toFixed(2);
        $('selEditStyleAlign').value = normalizeAlign(base.align);
        $('chkEditStyleBold').checked = !!base.bold;
        $('chkEditStyleItalic').checked = !!base.italic;
        $('chkEditStyleUpper').checked = !!base.uppercase;
        $('chkEditStyleAutoFit').checked = base.autoFit !== false;
        $('inpEditStyleColor').value = base.color || '#14141d';
        $('chkEditStyleStroke').checked = !!base.strokeEnabled;
        $('inpEditStyleStrokeColor').value = base.strokeColor || '#ffffff';
        $('inpEditStyleStrokeW').value = Number(base.strokeWidth ?? 4);
        $('btnDeleteEditingStyle').style.display = existingStyle ? 'inline-flex' : 'none';
        $('wrapApplyStyleToPage').style.display = existingStyle ? 'flex' : 'none';
        $('btnConfirmSaveStyle').textContent = existingStyle ? 'Guardar cambios' : 'Crear estilo';

        if ($('inpSearchStyleFont')) $('inpSearchStyleFont').value = '';
        if ($('inpAddPcFont')) $('inpAddPcFont').value = '';
        // Auto-select dark preview background for very light text colors so preview is immediately legible
        const hex = (base.color || '#14141d').replace('#', '');
        const r = parseInt(hex.slice(0,2), 16) || 0, g = parseInt(hex.slice(2,4), 16) || 0, bl = parseInt(hex.slice(4,6), 16) || 0;
        const luma = 0.299 * r + 0.587 * g + 0.114 * bl;
        state.stylePreviewDarkBg = luma > 185;
        $('styleLivePreviewWrap').classList.toggle('dark-bg', state.stylePreviewDarkBg);
        $('btnToggleStylePreviewBg').textContent = state.stylePreviewDarkBg ? 'Fondo claro' : 'Fondo oscuro';

        renderStyleFontPickerList('');
        updateStyleModalPreview();

        $('styleModal').classList.add('open');
        const activeRow = $('styleFontPreviewList').querySelector('.font-preview-item.active');
        if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
        $('inpNewStyleName').focus();
      }

      function syncStyleModalFontSelect(selectedFamily) {
        const selFont = $('selEditStyleFont');
        if (!selFont) return;
        const chosen = normalizeFontName(selectedFamily || selFont.value || 'Comic Neue') || 'Comic Neue';
        const seen = new Set();
        selFont.innerHTML = '';
        [...$('selFontFamily').options].forEach(o => {
          const v = normalizeFontName(o.value);
          if (!v || seen.has(v)) return;
          seen.add(v);
          const opt = document.createElement('option');
          opt.value = v;
          opt.textContent = o.textContent;
          selFont.appendChild(opt);
        });
        if (!seen.has(chosen)) {
          const opt = document.createElement('option');
          opt.value = chosen;
          opt.textContent = chosen;
          selFont.appendChild(opt);
        }
        selFont.value = chosen;
      }

      function renderStyleFontPickerList(filterText = '') {
        const listEl = $('styleFontPreviewList');
        const selFont = $('selEditStyleFont');
        if (!listEl || !selFont) return;
        const q = String(filterText || '').trim().toLowerCase();
        const currentVal = normalizeFontName(selFont.value || 'Comic Neue');
        const fonts = [...selFont.options].map(o => normalizeFontName(o.value)).filter(Boolean);
        const filtered = q ? fonts.filter(f => f.toLowerCase().includes(q)) : fonts;

        listEl.innerHTML = '';
        if (filtered.length === 0) {
          const empty = document.createElement('div');
          empty.style.cssText = 'padding:10px;font-size:11px;color:var(--text-muted);text-align:center;';
          empty.textContent = 'Sin coincidencias. Puedes escribir el nombre de la fuente de tu dispositivo abajo.';
          listEl.appendChild(empty);
          return;
        }
        const frag = document.createDocumentFragment();
        const pillLabels = { pc: 'Sistema', saved: 'Guardada', web: 'Web' };
        filtered.forEach(fam => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'font-preview-item' + (fam === currentVal ? ' active' : '');
          btn.dataset.font = fam;

          const nameCol = document.createElement('span');
          nameCol.className = 'font-preview-name-col';

          const nameSpan = document.createElement('span');
          nameSpan.className = 'font-preview-name';
          nameSpan.textContent = fam;

          const origin = getFontOrigin(fam);
          const pill = document.createElement('span');
          pill.className = `font-origin-pill ${origin}`;
          pill.textContent = pillLabels[origin] || 'Local';

          nameCol.appendChild(nameSpan);
          nameCol.appendChild(pill);

          const sample = document.createElement('span');
          sample.className = 'font-preview-sample';
          sample.style.fontFamily = `"${fam}", sans-serif`;
          sample.textContent = 'AaBbCc ¡Hola!';

          btn.appendChild(nameCol);
          btn.appendChild(sample);

          btn.addEventListener('click', () => {
            selFont.value = fam;
            listEl.querySelectorAll('.font-preview-item.active').forEach(el => el.classList.remove('active'));
            btn.classList.add('active');
            updateStyleModalPreview();
          });
          frag.appendChild(btn);
        });
        listEl.appendChild(frag);
      }

      function updateStyleModalPreview() {
        const txt = $('styleLivePreviewText');
        const meta = $('lblStylePreviewMeta');
        if (!txt || !$('selEditStyleFont')) return;
        const fam = normalizeFontName($('selEditStyleFont').value || 'Comic Neue') || 'Comic Neue';
        const realSize = clamp(Number($('inpEditStyleSize').value) || 28, 4, 240);
        const previewSize = clamp(realSize, 13, 40);
        const lh = clamp(Number($('inpEditStyleLH').value) || 1.16, 0.8, 2.5);
        const align = normalizeAlign($('selEditStyleAlign').value);
        const bold = $('chkEditStyleBold').checked;
        const italic = $('chkEditStyleItalic').checked;
        const upper = $('chkEditStyleUpper').checked;
        const color = $('inpEditStyleColor').value || '#14141d';
        const strokeOn = $('chkEditStyleStroke').checked;
        const strokeColor = $('inpEditStyleStrokeColor').value || '#ffffff';
        const strokeW = clamp(Number($('inpEditStyleStrokeW').value) || 0, 0, 28);

        txt.style.fontFamily = `"${fam}", sans-serif`;
        txt.style.fontSize = `${previewSize}px`;
        txt.style.lineHeight = String(lh);
        txt.style.textAlign = align;
        txt.style.fontWeight = bold ? '700' : '400';
        txt.style.fontStyle = italic ? 'italic' : 'normal';
        txt.style.textTransform = upper ? 'uppercase' : 'none';
        txt.style.color = color;

        if (strokeOn && strokeW > 0) {
          const sw = Math.min(4, Math.max(1, strokeW * 0.45));
          const offsets = [
            [-sw, 0], [sw, 0], [0, -sw], [0, sw],
            [-sw * 0.7, -sw * 0.7], [sw * 0.7, -sw * 0.7], [-sw * 0.7, sw * 0.7], [sw * 0.7, sw * 0.7]
          ];
          txt.style.textShadow = offsets.map(([ox, oy]) => `${ox.toFixed(1)}px ${oy.toFixed(1)}px 0 ${strokeColor}`).join(', ');
        } else {
          txt.style.textShadow = 'none';
        }
        if (meta) meta.textContent = `${fam} · ${realSize}px`;
      }

      // Live bindings inside #styleModal
      ['inpEditStyleSize','inpEditStyleLH','selEditStyleAlign','chkEditStyleBold','chkEditStyleItalic','chkEditStyleUpper','inpEditStyleColor','chkEditStyleStroke','inpEditStyleStrokeColor','inpEditStyleStrokeW','selEditStyleFont'].forEach(id => {
        const el = $(id);
        if (!el) return;
        el.addEventListener('input', updateStyleModalPreview);
        el.addEventListener('change', updateStyleModalPreview);
      });
      $('inpSearchStyleFont').addEventListener('input', (e) => renderStyleFontPickerList(e.target.value));
      $('btnToggleStylePreviewBg').addEventListener('click', () => {
        state.stylePreviewDarkBg = !state.stylePreviewDarkBg;
        $('styleLivePreviewWrap').classList.toggle('dark-bg', state.stylePreviewDarkBg);
        $('btnToggleStylePreviewBg').textContent = state.stylePreviewDarkBg ? 'Fondo claro' : 'Fondo oscuro';
      });
      $('btnDetectPcFontsModal').addEventListener('click', () => detectAllPCFonts());
      $('btnLoadFontFromModal').addEventListener('click', () => $('fileFontInput').click());
      $('btnAddPcFont').addEventListener('click', () => {
        const fam = addManualPcFont($('inpAddPcFont').value);
        if (!fam) return;
        $('inpAddPcFont').value = '';
        syncStyleModalFontSelect(fam);
        renderStyleFontPickerList($('inpSearchStyleFont').value);
        updateStyleModalPreview();
        const activeRow = $('styleFontPreviewList').querySelector('.font-preview-item.active');
        if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
      });
      $('inpAddPcFont').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); $('btnAddPcFont').click(); }
      });

      $('btnSaveStylePreset').addEventListener('click', () => openStyleEditorModal(null));
      const closeStyleModal = () => { state.editingStyleId = null; $('styleModal').classList.remove('open'); };
      $('btnCloseStyleModal').addEventListener('click', closeStyleModal);
      $('btnCancelStyleModal').addEventListener('click', closeStyleModal);

      $('btnDeleteEditingStyle').addEventListener('click', () => {
        if (!state.editingStyleId) return;
        const idx = state.styles.findIndex(s => s.id === state.editingStyleId);
        if (idx >= 0) {
          const removed = state.styles[idx];
          state.styles.splice(idx, 1);
          if (state.activeStyleId === removed.id) state.activeStyleId = state.styles[0]?.id || '';
          saveStylesToStorage(); closeStyleModal(); renderStylesUI();
          showToast(`Estilo "${removed.name}" eliminado.`, 'info');
        }
      });

      $('btnConfirmSaveStyle').addEventListener('click', () => {
        const name = $('inpNewStyleName').value.trim(); if (!name) { showToast('Escribe un nombre.', 'warn'); return; }
        const prefixes = $('inpNewStylePrefix').value.split(',').map(s => s.trim()).filter(Boolean);
        const prefix = prefixes[0] || '';
        let folderId = $('selNewStyleFolder').value || '';
        if (!folderId || folderId === '__new_default__' || !state.styleFolders.some(f => f.id === folderId)) {
          folderId = ensureFolder('Mis estilos');
        }
        state.activeStyleFolderId = folderId;
        const existing = state.editingStyleId ? state.styles.find(s => s.id === state.editingStyleId) : null;
        const base = cloneStyle(existing || getEditableStyleTarget());
        const updated = cloneStyle({
          ...base,
          id: existing ? existing.id : uid('style'),
          folderId, name, prefix, prefixes,
          mode: $('selEditStyleMode').value || 'bubble',
          fontFamily: $('selEditStyleFont').value || base.fontFamily,
          fontSize: clamp(Number($('inpEditStyleSize').value) || 28, 4, 240),
          lineHeight: clamp(Number($('inpEditStyleLH').value) || 1.16, 0.8, 2.5),
          align: normalizeAlign($('selEditStyleAlign').value),
          bold: $('chkEditStyleBold').checked,
          italic: $('chkEditStyleItalic').checked,
          uppercase: $('chkEditStyleUpper').checked,
          autoFit: $('chkEditStyleAutoFit').checked,
          color: $('inpEditStyleColor').value || '#14141d',
          strokeEnabled: $('chkEditStyleStroke').checked,
          strokeColor: $('inpEditStyleStrokeColor').value || '#ffffff',
          strokeWidth: clamp(Number($('inpEditStyleStrokeW').value) || 0, 0, 28),
          dot: base.fx.gradEnabled ? base.fx.gradColor1 : ($('inpEditStyleColor').value === '#14141d' ? '#c084fc' : $('inpEditStyleColor').value)
        });

        if (existing) {
          const idx = state.styles.findIndex(s => s.id === existing.id);
          state.styles[idx] = updated;
          if (state.activeStyleId === updated.id) state.toolStyle = resolveStyleWithTopLocks(updated);
          if ($('chkApplyStyleToPage').checked) {
            const scope = ($('selApplyStyleScope') && $('selApplyStyleScope').value) || 'page';
            const applyToLayerList = (list, isCurPage) => {
              let touched = 0;
              (list || []).forEach(l => {
                if (isWatermarkLayer(l)) return;
                const lineItem = l.lineIndex !== null ? state.scriptLines[l.lineIndex] : null;
                if ((lineItem && lineItem.styleId === updated.id) || (isCurPage && l.id === state.selectedLayerId)) {
                  l.style = cloneStyle(updated);
                  computeLayerLayout(l, false);
                  touched++;
                }
              });
              return touched;
            };
            if (scope === 'chapter' && state.pages.length > 0) {
              saveActivePageState();
              const activeIdx = state.activePageIndex;
              for (let pi = 0; pi < state.pages.length; pi++) {
                const pg = state.pages[pi];
                if (pi === activeIdx) {
                  applyToLayerList(state.layers, true);
                } else {
                  const prevBg = state.bgCanvas, prevImgData = state.bgImageData, prevW = state.imgWidth, prevH = state.imgHeight;
                  state.bgCanvas = pg.bgCanvas; state.bgImageData = pg.bgImageData; state.imgWidth = pg.imgWidth; state.imgHeight = pg.imgHeight;
                  applyToLayerList(pg.layers, false);
                  state.bgCanvas = prevBg; state.bgImageData = prevImgData; state.imgWidth = prevW; state.imgHeight = prevH;
                }
              }
            } else {
              applyToLayerList(state.layers, true);
            }
          }
          pushHistory(`Editar estilo "${name}"`);
        } else {
          state.styles.push(updated);
          state.activeStyleId = updated.id;
          state.toolStyle = cloneStyle(updated);
        }
        saveStylesToStorage(); closeStyleModal(); syncAllUI(); render();
        showToast(existing ? `Estilo "${name}" actualizado.` : `Estilo "${name}" creado.`, 'success');
      });

      // Import Styles (.asl / .json / .tpl)
      $('btnImportStyles').addEventListener('click', () => $('fileStylesImport').click());
      $('fileStylesImport').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          if (f.name.toLowerCase().endsWith('.asl')) {
            const imported = parseAslBinaryBestEffort(await f.arrayBuffer(), f.name);
            imported.forEach(st => state.styles.push(st));
            if (state.styleFolders.length) {
              const latestWithStyles = [...state.styleFolders].reverse().find(fl => state.styles.some(st => st.folderId === fl.id));
              if (latestWithStyles) state.activeStyleFolderId = latestWithStyles.id;
            }
            saveStylesToStorage(); renderStylesUI();
            showToast(`Se importaron ${imported.length} estilos .ASL de Photopea/Photoshop.`, 'success');
          } else {
            const parsed = JSON.parse(await f.text());
            const rgbObjToHex = (c) => {
              if (!c || typeof c !== 'object') return null;
              const r = clamp(Math.round(Number(c.red ?? c.r ?? 0)), 0, 255);
              const g = clamp(Math.round(Number(c.green ?? c.g ?? 0)), 0, 255);
              const b = clamp(Math.round(Number(c.blue ?? c.b ?? 0)), 0, 255);
              return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
            };
            const mapImportedStyle = (rawSt, folderId, fallbackIdx) => {
              // Typer native exportedStyles entry
              if (rawSt && rawSt.textProps && rawSt.textProps.layerText) {
                const lt = rawSt.textProps.layerText;
                const ts = (lt.textStyleRange && lt.textStyleRange[0] && lt.textStyleRange[0].textStyle) || {};
                const ps = (lt.paragraphStyleRange && lt.paragraphStyleRange[0] && lt.paragraphStyleRange[0].paragraphStyle) || {};
                const sk = rawSt.stroke || {};
                const fName = ts.fontName || ts.fontPostScriptName || 'Comic Neue';
                const variant = `${ts.fontStyleName || ''} ${fName}`;
                const sz = Number(ts.size ?? ts.impliedFontSize ?? 28) || 28;
                const ld = ts.leading ? Number(ts.leading) / sz : 1.16;
                const prefs = Array.isArray(rawSt.prefixes) ? rawSt.prefixes : (rawSt.prefix ? [rawSt.prefix] : []);
                return cloneStyle({
                  ...BASE_TOOL_STYLE,
                  id: uid('imp'), folderId,
                  name: String(rawSt.name || `Estilo ${fallbackIdx}`).trim(),
                  prefix: prefs[0] || '', prefixes: prefs,
                  dot: rawSt.prefixColor || rgbObjToHex(ts.color) || '#a882ff',
                  fontFamily: fName, fontSize: sz,
                  bold: /bold|black|heavy|semibold/i.test(variant) || !!ts.syntheticBold,
                  italic: /italic|oblique/i.test(variant) || !!ts.syntheticItalic,
                  uppercase: ts.fontCaps === 'allCaps',
                  align: normalizeAlign(ps.alignment || 'center'),
                  lineHeight: isFinite(ld) && ld >= 0.7 && ld <= 3.5 ? ld : 1.16,
                  color: rgbObjToHex(ts.color) || '#14141d',
                  strokeEnabled: !!(sk.enabled && Number(sk.size) > 0),
                  strokeWidth: Number(sk.size) || 4,
                  strokeColor: rgbObjToHex(sk.color) || '#ffffff'
                });
              }
              // Zumi Typer / Toonaris / generic JSON style
              const prefs = Array.isArray(rawSt.prefixes) ? rawSt.prefixes : (rawSt.prefix ? [rawSt.prefix] : (rawSt.sym ? [rawSt.sym] : []));
              return cloneStyle({
                ...BASE_TOOL_STYLE, ...rawSt,
                _zumiNorm: false,
                id: uid('imp'),
                folderId,
                name: rawSt.name || rawSt.title || rawSt.n || `Estilo ${fallbackIdx}`,
                prefix: prefs[0] || '',
                prefixes: prefs,
                align: normalizeAlign(rawSt.align)
              });
            };

            let count = 0;
            const defaultFolderName = `Importados (${f.name.replace(/\.[^.]+$/, '')})`;

            // Case A: Zumi Typer library with nested folders[].styles[]
            if (Array.isArray(parsed.folders) && parsed.folders.some(fl => Array.isArray(fl.styles))) {
              parsed.folders.forEach(fl => {
                const fid = ensureFolder(fl.name || defaultFolderName);
                (fl.styles || []).forEach(rawSt => {
                  state.styles.push(mapImportedStyle(rawSt, fid, ++count));
                });
              });
            // Case B: Typer exportedStyles
            } else if (Array.isArray(parsed.exportedStyles)) {
              const fid = ensureFolder(parsed.name || defaultFolderName);
              parsed.exportedStyles.forEach(rawSt => {
                state.styles.push(mapImportedStyle(rawSt, fid, ++count));
              });
            // Case C: Flat array or { folders, styles / presets } (TyperTools / Toonaris / Zumi Scan / Zumi Typer v3)
            } else {
              const importedFolderIdMap = new Map();
              const newlyCreatedFolderIds = [];
              if (Array.isArray(parsed.folders)) {
                parsed.folders.forEach(fl => {
                  if (!fl || typeof fl !== 'object') return;
                  const cleanName = String(fl.name || defaultFolderName).trim() || defaultFolderName;
                  const existing = state.styleFolders.find(x => (fl.id && x.id === fl.id) || x.name.toLowerCase() === cleanName.toLowerCase());
                  if (existing) {
                    if (fl.id) importedFolderIdMap.set(String(fl.id), existing.id);
                    importedFolderIdMap.set(cleanName.toLowerCase(), existing.id);
                  } else {
                    const newId = fl.id ? String(fl.id) : uid('fld');
                    state.styleFolders.push({ id: newId, name: cleanName, collapsed: false });
                    newlyCreatedFolderIds.push(newId);
                    if (fl.id) importedFolderIdMap.set(String(fl.id), newId);
                    importedFolderIdMap.set(cleanName.toLowerCase(), newId);
                  }
                });
              }
              const list = Array.isArray(parsed) ? parsed : (parsed.styles || parsed.presets || []);
              let fallbackFolderId = null;
              const getFallbackFolder = () => {
                if (!fallbackFolderId) {
                  fallbackFolderId = ensureFolder(defaultFolderName);
                  newlyCreatedFolderIds.push(fallbackFolderId);
                }
                return fallbackFolderId;
              };
              list.forEach(rawSt => {
                const rawFid = rawSt.folderId != null ? String(rawSt.folderId).trim() : '';
                const rawFolderRef = rawSt.folder != null ? String(rawSt.folder).trim() : '';
                let fid = '';
                if (rawFid && importedFolderIdMap.has(rawFid)) fid = importedFolderIdMap.get(rawFid);
                else if (rawFid && state.styleFolders.some(x => x.id === rawFid)) fid = rawFid;
                else if (rawFolderRef && importedFolderIdMap.has(rawFolderRef)) fid = importedFolderIdMap.get(rawFolderRef);
                else if (rawFolderRef && importedFolderIdMap.has(rawFolderRef.toLowerCase())) fid = importedFolderIdMap.get(rawFolderRef.toLowerCase());
                else if (rawFolderRef && state.styleFolders.some(x => x.id === rawFolderRef)) fid = rawFolderRef;
                else if (rawFolderRef) {
                  const byName = state.styleFolders.find(x => x.name.toLowerCase() === rawFolderRef.toLowerCase());
                  fid = byName ? byName.id : ensureFolder(rawFolderRef);
                } else {
                  fid = getFallbackFolder();
                }
                state.styles.push(mapImportedStyle(rawSt, fid, ++count));
              });
              // Never leave empty wrapper folders behind from this import
              if (newlyCreatedFolderIds.length) {
                state.styleFolders = state.styleFolders.filter(fl =>
                  !newlyCreatedFolderIds.includes(fl.id) || state.styles.some(st => st.folderId === fl.id)
                );
              }
            }
            if (state.styleFolders.length) {
              const latestWithStyles = [...state.styleFolders].reverse().find(fl => state.styles.some(st => st.folderId === fl.id));
              if (latestWithStyles) {
                state.activeStyleFolderId = latestWithStyles.id;
                rebindScriptLinesToActiveFolder();
              }
            }
            saveStylesToStorage(); renderStylesUI();
            showToast(`Se importaron ${count} estilos correctamente (alineación centrada normalizada).`, 'success');
          }
        } catch (err) { showToast('No se pudo importar estilos: ' + (err.message || err), 'error'); }
        e.target.value = '';
      });

      // Export Styles Modal (.ASL & .JSON)
      $('btnOpenExportStylesModal').addEventListener('click', () => $('exportStylesModal').classList.add('open'));
      const closeExportStylesModal = () => $('exportStylesModal').classList.remove('open');
      $('btnCloseExportStylesModal').addEventListener('click', closeExportStylesModal);
      $('btnCancelExportStylesModal').addEventListener('click', closeExportStylesModal);

      $('btnExportStylesAsl').addEventListener('click', async () => {
        const bytes = buildPhotopeaAslBinary(state.styles);
        closeExportStylesModal();
        const dl = await downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), 'estilos.asl');
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Biblioteca .ASL exportada (${state.styles.length} estilos listos para Photopea / Photoshop).`, 'success');
        }
      });

      $('btnExportStylesJson').addEventListener('click', async () => {
        const payload = { app: 'ZumiTyperStyles', version: 3, folders: state.styleFolders, styles: state.styles };
        closeExportStylesModal();
        const dl = await downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'estilos.json');
        if (dl.status === 'downloaded' || dl.status === 'shared' || dl.status === 'host_saved') {
          showToast(`Biblioteca JSON exportada (${state.styleFolders.length} carpetas, ${state.styles.length} estilos).`, 'success');
        }
      });

      // Other standard controls (Tolerance, Quality, Offsets, Fonts, JSON OCR, Lossy Export, PSD, Shortcuts)
      $('inpTolerance').addEventListener('change', (e) => { state.tolerance = clamp(Number(e.target.value) || 38, 8, 95); const sel = getSelectedLayer(); if (sel && (sel.mode === 'bubble' || sel.mode === 'perspective')) { computeLayerLayout(sel, true); render(); } });
      // Export quality is managed inside the Export modal
      $('inpOffsetX').addEventListener('input', (e) => { const sel = getSelectedLayer(); if (sel && !sel.locked) { sel.offsetX = Number(e.target.value) || 0; render(); scheduleSessionAutoSave(1600); } });
      $('inpOffsetY').addEventListener('input', (e) => { const sel = getSelectedLayer(); if (sel && !sel.locked) { sel.offsetY = Number(e.target.value) || 0; render(); scheduleSessionAutoSave(1600); } });
      function applyManualWidthToSelected(targetW, commitHistory = false, label = 'Cambiar ancho de caja') {
        const sel = getSelectedTextLayer();
        if (!sel || sel.perspectiveEnabled) return;
        const w = clamp(Math.round(targetW), 28, Math.max(2400, state.imgWidth * 2));
        const vb = getLayerVisualBounds(sel);
        const ox = sel.offsetX || 0, oy = sel.offsetY || 0;
        const cx = (vb.x - ox) + vb.w / 2;
        const cy = (vb.y - oy) + vb.h / 2;
        if (sel.mode === 'narration') {
          sel.x = cx - w / 2;
          sel.w = w;
          sel.seedX = cx;
        } else if (sel.mode === 'floating') {
          const curH = sel.ocrBox ? Math.max(16, sel.ocrBox.h) : Math.max(16, vb.h);
          const curCy = sel.ocrBox ? (sel.ocrBox.y + sel.ocrBox.h / 2) : cy;
          sel.ocrBox = { x: cx - w / 2, y: curCy - curH / 2, w, h: curH };
          sel.seedX = cx;
          sel.seedY = curCy;
        } else if (sel.mode === 'bubble') {
          sel.manualWidth = w;
        }
        computeLayerLayout(sel, false);
        if (commitHistory) pushHistory(label); else scheduleSessionAutoSave(1600);
        syncToolbarUI();
        render();
      }
      $('inpLayerBoxW').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (isFinite(v) && v >= 28) applyManualWidthToSelected(v, false);
      });
      $('inpLayerBoxW').addEventListener('change', (e) => {
        const v = Number(e.target.value);
        if (isFinite(v) && v >= 28) applyManualWidthToSelected(v, true, 'Ajustar ancho de caja');
      });
      $('btnExpandSingleLine').addEventListener('click', () => {
        const sel = getSelectedTextLayer();
        if (!sel || sel.perspectiveEnabled) return;
        const s = sel.style;
        const text = (sel.text || '').trim() || '...';
        const display = s.uppercase ? text.toUpperCase() : text;
        const fontSize = Math.max(4, s.fontSize || 28);
        measureCtx.font = buildCanvasFont(s, fontSize);
        const lines = display.split(/\r?\n/).map(ln => ln.trim()).filter(Boolean);
        const maxLineW = Math.max(...(lines.length ? lines : [display]).map(ln => measureCtx.measureText(ln).width), 24);
        const pad = Math.min(s.margin || 12, 18);
        const targetW = Math.ceil(maxLineW + pad * 2 + 22);
        const targetH = Math.ceil(Math.max(1, lines.length) * fontSize * (s.lineHeight || 1.16) + pad * 2 + 10);
        const vb = getLayerVisualBounds(sel);
        const ox = sel.offsetX || 0, oy = sel.offsetY || 0;
        const cx = (vb.x - ox) + vb.w / 2;
        const cy = (vb.y - oy) + vb.h / 2;
        if (sel.mode === 'floating') {
          const curH = Math.max(targetH, sel.ocrBox ? sel.ocrBox.h : vb.h);
          sel.ocrBox = { x: cx - targetW / 2, y: cy - curH / 2, w: targetW, h: curH };
          sel.seedX = cx; sel.seedY = cy;
        } else if (sel.mode === 'narration') {
          sel.w = targetW;
          sel.h = Math.max(sel.h, targetH);
          sel.x = cx - targetW / 2;
          sel.y = cy - sel.h / 2;
        } else if (sel.mode === 'bubble') {
          sel.manualWidth = targetW;
          sel.manualHeight = Math.max(sel.manualHeight || vb.h, targetH);
        }
        computeLayerLayout(sel, false);
        pushHistory('Extender a 1 línea');
        syncAllUI();
        render();
        showToast('Caja extendida para ajustar el texto en 1 línea.', 'success');
      });
      $('btnNarrationBgToggle').addEventListener('click', () => updateStyleProp('boxBgEnabled', !getEditableStyleTarget().boxBgEnabled, false, 'Fondo caja'));
      $('inpBoxBgColor').addEventListener('input', (e) => updateStyleProp('boxBgColor', e.target.value, false));
      $('btnClearLayers').addEventListener('click', async () => {
        if (!state.layers.length) return;
        const ok = await confirmStudioAction({
          title: 'Limpiar capas de la página',
          message: `Se eliminarán las ${state.layers.length} capas de esta página (puedes deshacerlo con Ctrl+Z).`,
          confirmLabel: 'Limpiar capas',
          danger: true
        });
        if (!ok) return;
        state.layers = []; setSingleSelectedLayer(null); pushHistory('Limpiar capas'); syncAllUI(); render();
      });
      // Demo pages removed by user preference — starts clean.

      $('btnUndo').addEventListener('click', () => restoreHistory(state.historyIndex - 1));
      $('btnRedo').addEventListener('click', () => restoreHistory(state.historyIndex + 1));
      function zoomCentered(factor, anchorX, anchorY) {
        const r = stage.getBoundingClientRect();
        const cx = (anchorX != null) ? anchorX : r.width / 2, cy = (anchorY != null) ? anchorY : r.height / 2;
        const nextZoom = clamp(state.zoom * factor, 0.12, 4.5);
        const ratio = nextZoom / state.zoom;
        state.panX = cx - (cx - state.panX) * ratio;
        state.panY = cy - (cy - state.panY) * ratio;
        state.zoom = nextZoom;
        clampPan(); updateStatusBar(); render();
      }
      $('btnZoomIn').addEventListener('click', () => zoomCentered(1.2));
      $('btnZoomOut').addEventListener('click', () => zoomCentered(1 / 1.2));
      $('btnZoomWidth').addEventListener('click', fitWidthToStage);
      $('btnZoomFit').addEventListener('click', fitCanvasToStage);
      $('btnZoom100').addEventListener('click', () => { const r = stage.getBoundingClientRect(); state.zoom = 1; state.panX = (r.width - state.imgWidth) / 2; state.panY = 36; clampPan(); updateStatusBar(); render(); });

      $('btnLoadFont').addEventListener('click', () => $('fileFontInput').click());
      $('fileFontInput').addEventListener('change', async (e) => {
        const files = [...(e.target.files || [])]; if (!files.length) return;
        let lastLoaded = '';
        let okCount = 0;
        for (const f of files) {
          try {
            const fn = f.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'FuenteLocal';
            const buf = await f.arrayBuffer();
            const ff = new FontFace(fn, buf.slice(0)); await ff.load(); document.fonts.add(ff);
            await saveFontToIndexedDB(fn, buf);
            ensureFontInDropdown(fn, ' (Guardada)');
            lastLoaded = fn; okCount++;
          } catch (_) {}
        }
        if (okCount > 0) {
          if (lastLoaded) {
            if ($('styleModal') && $('styleModal').classList.contains('open')) {
              syncStyleModalFontSelect(lastLoaded);
              renderStyleFontPickerList($('inpSearchStyleFont').value);
              updateStyleModalPreview();
            } else {
              updateStyleProp('fontFamily', lastLoaded, false, `Fuente ${lastLoaded}`);
            }
          }
          showToast(`${okCount} fuente(s) cargadas y guardadas permanentemente.`, 'success');
        } else {
          showToast('No se pudo cargar ninguna fuente.', 'error');
        }
        e.target.value = '';
      });

      $('btnOpenJsonModal').addEventListener('click', () => {
        const cur = state.scriptLines.filter(l => l.type === 'line' && (l.pageIndex === undefined || l.pageIndex === state.activePageIndex)).map(l => ({
          x: l.ocrBox ? l.ocrBox.x : 100, y: l.ocrBox ? l.ocrBox.y : 100, w: l.ocrBox ? l.ocrBox.w : 220, h: l.ocrBox ? l.ocrBox.h : 120,
          text: l.rawText || l.text
        }));
        $('jsonPasteArea').value = JSON.stringify(cur, null, 2);
        $('jsonModal').classList.add('open');
      });
      const closeJsonModal = () => $('jsonModal').classList.remove('open');
      $('btnCloseJsonModal').addEventListener('click', closeJsonModal); $('btnCancelJsonModal').addEventListener('click', closeJsonModal);
      $('btnPickJsonFile').addEventListener('click', () => $('fileJsonInput').click());
      $('fileJsonInput').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) { $('jsonPasteArea').value = await f.text(); showToast(`${f.name} listo.`, 'info'); } e.target.value = ''; });
      $('btnLoadProjectFile').addEventListener('click', () => $('fileProjectInput').click());
      function rebuildProjectLayer(l) {
        const st = cloneStyle(l.style);
        if (st.fx && st.fx.patternEnabled && st.fx.patternId === 'custom' && st.fx.patternCustomDataUrl) {
          if (!customPatternImgCache.has(st.fx.patternCustomDataUrl)) {
            const im = new Image();
            im.onload = () => {
              state.layers.forEach(ly => { if (!isWatermarkLayer(ly)) ly.renderCache = null; });
              render();
            };
            im.src = st.fx.patternCustomDataUrl;
            customPatternImgCache.set(st.fx.patternCustomDataUrl, im);
          }
        }
        const rebuilt = {
          ...l,
          style: st,
          transform: makeDefaultTransform(l.transform || {}),
          ocrBox: l.ocrBox ? { ...l.ocrBox } : null,
          quad: l.quad ? l.quad.map(p => ({ ...p })) : null,
          richSpans: Array.isArray(l.richSpans) ? l.richSpans.map(sp => ({ ...sp })) : [],
          maskStrokes: cloneMaskStrokes(l.maskStrokes),
          geometry: null, layout: null, renderCache: null
        };
        if (!isWatermarkLayer(rebuilt)) computeLayerLayout(rebuilt, !rebuilt.quad && rebuilt.mode === 'bubble');
        return rebuilt;
      }

      async function applyPendingProjectToLoadedPages(silent = false) {
        const pending = state.pendingProjectPages;
        if (!Array.isArray(pending) || !pending.length || state.pages.length === 0) return 0;
        let totalRestored = 0;
        let matchedPages = 0;
        const usedPageIndices = new Set();

        const prevCtx = {
          activePageIndex: state.activePageIndex,
          imageName: state.imageName,
          imgWidth: state.imgWidth,
          imgHeight: state.imgHeight,
          bgCanvas: state.bgCanvas,
          bgImageData: state.bgImageData,
          rawCanvas: state.rawCanvas
        };

        try {
          for (let pi = 0; pi < pending.length; pi++) {
            const sp = pending[pi];
            let targetIdx = matchLoadedPageIndexForFilename(sp.name, -1);
            if (targetIdx < 0 || targetIdx >= state.pages.length || usedPageIndices.has(targetIdx)) {
              if (pi < state.pages.length && !usedPageIndices.has(pi)) targetIdx = pi;
              else targetIdx = state.pages.findIndex((_, idx) => !usedPageIndices.has(idx));
            }
            if (targetIdx < 0 || targetIdx >= state.pages.length) continue;
            usedPageIndices.add(targetIdx);
            matchedPages++;

            const pg = state.pages[targetIdx];
            state.activePageIndex = targetIdx;
            state.imageName = pg.name;
            state.imgWidth = pg.imgWidth;
            state.imgHeight = pg.imgHeight;
            state.bgCanvas = pg.bgCanvas;
            state.bgImageData = pg.bgImageData;
            state.rawCanvas = pg.rawCanvas || null;

            const rebuiltLayers = (sp.layers || []).map(rebuildProjectLayer);
            pg.layers = rebuiltLayers;
            pg.history = [{ label: 'Abrir proyecto', layers: cloneLayersSnapshotFrom(rebuiltLayers), selectedLayerId: rebuiltLayers[0]?.id || null }];
            pg.historyIndex = 0;
            totalRestored += rebuiltLayers.length;
          }
        } finally {
          state.activePageIndex = prevCtx.activePageIndex;
          state.imageName = prevCtx.imageName;
          state.imgWidth = prevCtx.imgWidth;
          state.imgHeight = prevCtx.imgHeight;
          state.bgCanvas = prevCtx.bgCanvas;
          state.bgImageData = prevCtx.bgImageData;
          state.rawCanvas = prevCtx.rawCanvas;
        }

        state.pendingProjectPages = null;
        const curIdx = clamp(state.activePageIndex, 0, state.pages.length - 1);
        const curPg = state.pages[curIdx];
        if (curPg) {
          state.activePageIndex = curIdx;
          state.imageName = curPg.name;
          state.imgWidth = curPg.imgWidth;
          state.imgHeight = curPg.imgHeight;
          state.bgCanvas = curPg.bgCanvas;
          state.bgImageData = curPg.bgImageData;
          state.rawCanvas = curPg.rawCanvas || null;
          state.layers = curPg.layers || [];
          state.history = curPg.history || [];
          state.historyIndex = curPg.historyIndex ?? 0;
          setSingleSelectedLayer(null);
          state.selectedLayerIds = state.selectedLayerId ? [state.selectedLayerId] : [];
        }
        syncAllUI();
        render();
        scheduleSessionAutoSave(800);
        if (!silent) {
          showToast(`Proyecto aplicado en ${matchedPages} pág${matchedPages === 1 ? '' : 's'} (${totalRestored} capas).`, 'success');
        }
        return totalRestored;
      }

      $('fileProjectInput').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const data = JSON.parse(await f.text());
          if (data.app !== 'ZumiTyper' || (!Array.isArray(data.layers) && !Array.isArray(data.pages))) throw new Error('Archivo .zumi.json inválido.');
          if (data.chapterName) state.chapterName = String(data.chapterName).trim();
          if (typeof data.tolerance === 'number') state.tolerance = data.tolerance;
          if (Array.isArray(data.styleFolders)) state.styleFolders = data.styleFolders;
          if (Array.isArray(data.styles)) state.styles = data.styles.map(cloneStyle);
          if (Array.isArray(data.scriptLines)) state.scriptLines = data.scriptLines;
          if (data.wmLibrary) {
            const hyd = (arr, kind) => (arr || []).map(a => { const im = new Image(); im.src = a.dataUrl; return { ...a, kind, imgEl: im }; });
            state.wmLibrary.banners = hyd(data.wmLibrary.banners, 'banner');
            state.wmLibrary.logos = hyd(data.wmLibrary.logos, 'logo');
            state.wmLibrary.activeBannerId = data.wmLibrary.activeBannerId || state.wmLibrary.banners[0]?.id || '';
            state.wmLibrary.activeLogoId = data.wmLibrary.activeLogoId || state.wmLibrary.logos[0]?.id || '';
          }
          const projectPages = (Array.isArray(data.pages) && data.pages.length > 0)
            ? data.pages.map((sp, idx) => ({ name: sp.name || `pagina_${idx + 1}`, layers: Array.isArray(sp.layers) ? sp.layers : [] }))
            : [{ name: data.imageName || 'pagina_1', layers: Array.isArray(data.layers) ? data.layers : [] }];

          state.pendingProjectPages = projectPages;
          closeJsonModal();

          if (state.pages.length > 0) {
            await applyPendingProjectToLoadedPages(false);
          } else {
            const totalPending = projectPages.reduce((acc, p) => acc + (p.layers ? p.layers.length : 0), 0);
            syncAllUI();
            render();
            showToast(`Proyecto cargado (${projectPages.length} págs · ${totalPending} capas). Ahora carga las imágenes del capítulo para aplicarlas automáticamente.`, 'success');
          }
        } catch (err) { showToast(err.message || 'Error al abrir proyecto.', 'error'); }
        e.target.value = '';
      });
      $('btnInsertSampleJson').addEventListener('click', () => {
        $('jsonPasteArea').value = JSON.stringify([
          { x: 112, y: 98, w: 296, h: 184, text: '¡Hola! ¿Cómo estás hoy?' },
          { x: 472, y: 204, w: 336, h: 222, text: 'Los prefijos aplican el estilo automáticamente.' },
          { x: 554, y: 726, w: 278, h: 90, text: 'N: Esa noche vibró su celular...' },
          { x: 110, y: 780, w: 320, h: 216, text: 'G: ¡NO PUEDE SER!' },
          { x: 135, y: 1145, w: 310, h: 130, text: 'SFX: ¡BZZZ!' },
          { x: 580, y: 960, w: 220, h: 280, text: 'TEL: MENSAJE NUEVO\n¿Nos vemos hoy a las 8?' }
        ], null, 2);
      });
      function extractPageNumberFromFilename(filename) {
        const stem = String(filename || '').replace(/\.[^.]+$/, '').toLowerCase().trim();
        if (!stem) return null;
        // 1) Pure numeric stem: "1", "01", "002"
        const pure = stem.match(/^(\d+)$/);
        if (pure) return Number(pure[1]);
        // 2) Leading page number before separator (Image Picka "1 - hash...", "01_clean", "2. limpio")
        const lead = stem.match(/^(\d+)(?:\s*[-_.\s()\[\]]|$)/);
        if (lead) return Number(lead[1]);
        // 3) Explicit page token anywhere: "page 2", "pag_03", "p04", "pág 5"
        const explicit = stem.match(/(?:^|[\s._-])(?:page|página|pagina|pág|pag|p)[\s._#-]*(\d+)/i);
        if (explicit) return Number(explicit[1]);
        // 4) Fallback: last numeric group (e.g. "cap12_03", "IMG_0014")
        const tail = stem.match(/(\d+)(?!.*\d)/);
        return tail ? Number(tail[1]) : null;
      }

      function getOcrPageKey(pageFilename, originalPageIndex) {
        return pageFilename ? String(pageFilename) : `orig_${originalPageIndex ?? 0}`;
      }

      function matchLoadedPageIndexStrict(filename, ocrKey = null) {
        if (ocrKey && state.ocrPageManualMap && Object.prototype.hasOwnProperty.call(state.ocrPageManualMap, ocrKey)) {
          const manualVal = state.ocrPageManualMap[ocrKey];
          if (manualVal === '__UNASSIGNED__') return { idx: -1, definite: true };
          const byId = state.pages.findIndex(p => p.id === manualVal);
          if (byId >= 0) return { idx: byId, definite: true };
        }
        const stemOf = (n) => String(n || '').replace(/\.[^.]+$/, '').toLowerCase().trim();
        const targetLow = String(filename || '').toLowerCase().trim();
        const targetStem = stemOf(filename);
        const targetNum = extractPageNumberFromFilename(filename);

        let hit = state.pages.findIndex(p => String(p.name || '').toLowerCase().trim() === targetLow);
        if (hit >= 0) return { idx: hit, definite: true };
        if (targetStem) {
          hit = state.pages.findIndex(p => stemOf(p.name) === targetStem);
          if (hit >= 0) return { idx: hit, definite: true };
        }
        if (targetNum !== null) {
          hit = state.pages.findIndex(p => extractPageNumberFromFilename(p.name) === targetNum);
          if (hit >= 0) return { idx: hit, definite: true };
        }
        return { idx: -1, definite: false };
      }

      function matchLoadedPageIndexForFilename(filename, fallbackIdx, ocrKey = null, claimedSet = null) {
        const strict = matchLoadedPageIndexStrict(filename, ocrKey);
        if (strict.definite) return strict.idx;
        if (claimedSet && claimedSet.has(fallbackIdx)) return -1;
        return fallbackIdx;
      }

      function relinkScriptLinesToLoadedPages() {
        // First pass: collect all loaded page indices claimed by manual/name/number matches
        const claimed = new Set();
        const resolvedByKey = new Map();
        for (const item of state.scriptLines) {
          if (item.pageFilename || item.originalPageIndex !== undefined) {
            const key = getOcrPageKey(item.pageFilename, item.originalPageIndex);
            if (!resolvedByKey.has(key)) {
              const res = matchLoadedPageIndexStrict(item.pageFilename, key);
              resolvedByKey.set(key, res);
              if (res.definite && res.idx >= 0) claimed.add(res.idx);
            }
          }
        }
        // Second pass: apply matches, avoiding fallback collisions on already-claimed pages
        let currentMappedIdx = 0;
        for (const item of state.scriptLines) {
          if (item.type === 'page' && (item.pageFilename || item.originalPageIndex !== undefined)) {
            const key = getOcrPageKey(item.pageFilename, item.originalPageIndex);
            const fallback = item.originalPageIndex ?? currentMappedIdx;
            currentMappedIdx = matchLoadedPageIndexForFilename(item.pageFilename, fallback, key, claimed);
            item.pageIndex = currentMappedIdx;
          } else if (item.type === 'line' && (item.pageFilename || item.originalPageIndex !== undefined)) {
            const key = getOcrPageKey(item.pageFilename, item.originalPageIndex);
            const fallback = item.originalPageIndex ?? item.pageIndex ?? 0;
            item.pageIndex = matchLoadedPageIndexForFilename(item.pageFilename, fallback, key, claimed);
          }
        }
        const curLine = state.scriptLines[state.activeLineIndex];
        if (!curLine || curLine.type !== 'line' || curLine.pageIndex !== state.activePageIndex) {
          const firstOnActive = state.scriptLines.findIndex(l => l.type === 'line' && l.pageIndex === state.activePageIndex);
          if (firstOnActive >= 0) state.activeLineIndex = firstOnActive;
        }
      }

      function collectOcrPageGroups() {
        const groups = [];
        const byKey = new Map();
        for (const item of state.scriptLines) {
          if (item.type === 'page') {
            const key = getOcrPageKey(item.pageFilename, item.originalPageIndex ?? ((item.pageNumber || 1) - 1));
            if (!byKey.has(key)) {
              const g = {
                key,
                filename: item.pageFilename || item.rawText || `Página ${item.pageNumber || groups.length + 1}`,
                originalPageIndex: item.originalPageIndex ?? ((item.pageNumber || 1) - 1),
                pageNumber: item.pageNumber || (groups.length + 1),
                currentPageIndex: item.pageIndex,
                lineCount: 0
              };
              byKey.set(key, g);
              groups.push(g);
            }
          } else if (item.type === 'line' && item.ocrBox) {
            const origIdx = item.originalPageIndex ?? item.pageIndex ?? 0;
            const key = getOcrPageKey(item.pageFilename, origIdx);
            if (!byKey.has(key)) {
              const g = {
                key,
                filename: item.pageFilename || `Página ${origIdx + 1}`,
                originalPageIndex: origIdx,
                pageNumber: origIdx + 1,
                currentPageIndex: item.pageIndex,
                lineCount: 0
              };
              byKey.set(key, g);
              groups.push(g);
            }
            byKey.get(key).lineCount++;
          }
        }
        return groups;
      }

      function openOcrMatchModal() {
        closeAllMenus();
        const listEl = $('ocrMatchList');
        if (!listEl) return;
        const groups = collectOcrPageGroups();
        if (!groups.length) {
          showToast('Aún no hay coordenadas OCR cargadas para emparejar.', 'warn');
          return;
        }
        if (!state.pages.length) {
          showToast('Primero carga tus imágenes limpias para poder emparejarlas con el OCR.', 'warn');
          return;
        }
        relinkScriptLinesToLoadedPages();
        const refreshed = collectOcrPageGroups();
        listEl.innerHTML = '';
        refreshed.forEach((g, idx) => {
          const row = document.createElement('div');
          row.style.cssText = 'display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:rgba(255,255,255,0.02);';

          const left = document.createElement('div');
          left.style.cssText = 'min-width:0;';
          const title = document.createElement('div');
          title.style.cssText = 'font-size:12px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
          title.textContent = `Pág ${idx + 1} · ${g.filename}`;
          title.title = g.filename;
          const sub = document.createElement('div');
          sub.style.cssText = 'font-size:11px;color:var(--text-muted);';
          sub.textContent = `${g.lineCount} ${g.lineCount === 1 ? 'globo OCR' : 'globos OCR'}`;
          left.appendChild(title);
          left.appendChild(sub);

          const arrow = document.createElement('span');
          arrow.style.cssText = 'color:var(--text-muted);font-size:12px;';
          arrow.textContent = '→';

          const sel = document.createElement('select');
          sel.dataset.ocrKey = g.key;
          sel.dataset.origIdx = String(g.originalPageIndex);
          sel.dataset.ocrFilename = g.filename;
          sel.style.cssText = 'width:100%;min-width:0;padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--bg-elevated, #1a1a22);color:var(--text);font-size:12px;';

          const optNone = document.createElement('option');
          optNone.value = '__UNASSIGNED__';
          optNone.textContent = '— Sin asignar —';
          sel.appendChild(optNone);

          state.pages.forEach((pg, pi) => {
            const opt = document.createElement('option');
            opt.value = pg.id;
            opt.textContent = `#${pi + 1} · ${pg.name}`;
            sel.appendChild(opt);
          });

          const curIdx = g.currentPageIndex;
          if (curIdx >= 0 && curIdx < state.pages.length) {
            sel.value = state.pages[curIdx].id;
          } else {
            sel.value = '__UNASSIGNED__';
          }

          row.appendChild(left);
          row.appendChild(arrow);
          row.appendChild(sel);
          listEl.appendChild(row);
        });
        $('ocrMatchModal').classList.add('open');
      }

      const closeOcrMatchModal = () => { if ($('ocrMatchModal')) $('ocrMatchModal').classList.remove('open'); };
      if ($('btnOpenOcrMatchModal')) $('btnOpenOcrMatchModal').addEventListener('click', openOcrMatchModal);
      if ($('btnTopOcrMatch')) $('btnTopOcrMatch').addEventListener('click', openOcrMatchModal);
      if ($('btnCloseOcrMatchModal')) $('btnCloseOcrMatchModal').addEventListener('click', closeOcrMatchModal);
      if ($('btnCancelOcrMatchModal')) $('btnCancelOcrMatchModal').addEventListener('click', closeOcrMatchModal);
      if ($('btnOcrAutoMatchNum')) {
        $('btnOcrAutoMatchNum').addEventListener('click', () => {
          const selects = Array.from(document.querySelectorAll('#ocrMatchList select'));
          selects.forEach((sel, idx) => {
            const fname = sel.dataset.ocrFilename || '';
            const num = extractPageNumberFromFilename(fname);
            let hit = -1;
            if (num !== null) hit = state.pages.findIndex(p => extractPageNumberFromFilename(p.name) === num);
            if (hit < 0 && idx < state.pages.length) hit = idx;
            sel.value = (hit >= 0 && state.pages[hit]) ? state.pages[hit].id : '__UNASSIGNED__';
          });
        });
      }
      if ($('btnOcrAutoMatchOrder')) {
        $('btnOcrAutoMatchOrder').addEventListener('click', () => {
          const selects = Array.from(document.querySelectorAll('#ocrMatchList select'));
          selects.forEach((sel, idx) => {
            sel.value = (idx < state.pages.length && state.pages[idx]) ? state.pages[idx].id : '__UNASSIGNED__';
          });
        });
      }
      if ($('btnApplyOcrMatch')) {
        $('btnApplyOcrMatch').addEventListener('click', () => {
          state.ocrPageManualMap = state.ocrPageManualMap || {};
          const selects = Array.from(document.querySelectorAll('#ocrMatchList select'));
          let assigned = 0;
          selects.forEach(sel => {
            const key = sel.dataset.ocrKey;
            if (!key) return;
            state.ocrPageManualMap[key] = sel.value;
            if (sel.value !== '__UNASSIGNED__') assigned++;
          });
          relinkScriptLinesToLoadedPages();
          closeOcrMatchModal();
          syncAllUI();
          render();
          scheduleSessionAutoSave(800);
          showToast(`Emparejamiento OCR aplicado (${assigned}/${selects.length} páginas enlazadas).`, 'success');
        });
      }

      function loadMultiPageOcrResult(res, autoPlace) {
        state.ocrPageManualMap = {};
        const allLines = [];
        res.pages.forEach((pg, pi) => {
          const mappedIdx = matchLoadedPageIndexForFilename(pg.filename, pi);
          allLines.push({
            id: uid('line'), type: 'page', pageNumber: pi + 1,
            pageIndex: mappedIdx, originalPageIndex: pi, pageFilename: pg.filename,
            text: `Page ${pi + 1} · ${pg.filename}`, rawText: `Page ${pi + 1}`, ocrBox: null
          });
          pg.items.forEach(it => {
            allLines.push({
              id: uid('line'), type: 'line',
              pageIndex: mappedIdx, originalPageIndex: pi, pageFilename: pg.filename,
              rawText: it.rawText || it.text || '', text: it.text || '',
              ocrBox: { x: it.x, y: it.y, w: it.w, h: it.h },
              modeHint: it.mode || null, styleId: it.styleId || null, prefix: it.prefix || '', rotationHint: it.rotation || 0
            });
          });
        });
        state.scriptLines = allLines;
        const firstOnActive = allLines.findIndex(l => l.type === 'line' && l.pageIndex === state.activePageIndex);
        state.activeLineIndex = firstOnActive >= 0 ? firstOnActive : Math.max(0, allLines.findIndex(l => l.type === 'line'));

        const totalBoxes = allLines.filter(l => l.type === 'line').length;
        if (state.pages.length === 0) {
          state.pendingAutoPlaceOcr = !!autoPlace;
          syncAllUI(); render();
          showToast(`JSON OCR cargado (${res.pages.length} págs · ${totalBoxes} globos). Ahora carga tus imágenes limpias${autoPlace ? ' y se colocarán automáticamente' : ''}.`, 'success');
        } else if (autoPlace) {
          autoPlaceAllFromOcr(false);
        } else {
          syncAllUI(); render();
          showToast(`Importadas ${res.pages.length} páginas (${totalBoxes} globos) desde Zumi OCR.`, 'success');
        }
        scheduleSessionAutoSave(900);
      }

      $('btnConfirmJsonImport').addEventListener('click', () => {
        try {
          const items = normalizeOcrJson($('jsonPasteArea').value);
          const autoPlace = $('chkAutoPlaceOnImport').checked;
          closeJsonModal();
          if (items && items.multiPage) loadMultiPageOcrResult(items, autoPlace);
          else loadOcrItems(items, autoPlace);
        } catch (err) { showToast('JSON inválido: ' + (err.message || 'revisa sintaxis'), 'error'); }
      });

      $('btnExportJpg').addEventListener('click', () => { closeAllMenus(); openExportModal('single', 'images'); });
      const closeExportModal = () => { if (!state.batchExportBusy) $('exportModal').classList.remove('open'); };
      $('btnCloseExportModal').addEventListener('click', closeExportModal); $('btnCancelExportModal').addEventListener('click', closeExportModal);
      $('btnExportScopeSingle').addEventListener('click', () => { state.exportScope = 'single'; syncExportModalUI(); refreshExportEstimate(); });
      $('btnExportScopeBatch').addEventListener('click', () => { state.exportScope = 'batch'; syncExportModalUI(); });
      $('selBatchContent').addEventListener('change', syncExportModalUI);
      $('selExportFormat').addEventListener('change', () => {
        syncExportModalUI();
        if (state.exportScope === 'single' && $('selExportFormat').value !== 'application/x-photoshop') refreshExportEstimate();
      });
      $('selExportResize').addEventListener('change', () => { if (state.exportScope === 'single') refreshExportEstimate(); });
      $('rngExportQuality').addEventListener('input', (e) => {
        state.jpgQuality = Number(e.target.value); $('lblExportQuality').textContent = `${state.jpgQuality}%`;
        document.querySelectorAll('[data-qpreset]').forEach(b => b.classList.toggle('active', Number(b.dataset.qpreset) === state.jpgQuality));
      });
      $('rngExportQuality').addEventListener('change', () => { if (state.exportScope === 'single') refreshExportEstimate(); });
      $('chkTargetMaxKb').addEventListener('change', () => { if (state.exportScope === 'single') refreshExportEstimate(); });
      $('inpTargetMaxKb').addEventListener('change', () => { if (state.exportScope === 'single') refreshExportEstimate(); });
      document.querySelectorAll('[data-qpreset]').forEach(btn => btn.addEventListener('click', () => {
        const q = Number(btn.dataset.qpreset); state.jpgQuality = q; $('rngExportQuality').value = q; $('chkTargetMaxKb').checked = false;
        document.querySelectorAll('[data-qpreset]').forEach(b => b.classList.toggle('active', b === btn));
        if (state.exportScope === 'single') refreshExportEstimate();
      }));
      $('btnDownloadOptimized').addEventListener('click', () => {
        if (state.exportScope === 'batch') runBatchChapterZipExport();
        else runOptimizedExport();
      });

      let keepInlineEditorOnBlur = false;
      document.addEventListener('pointerdown', (e) => {
        if (!state.editingLayerId) return;
        if (e.target && e.target.closest && (
          e.target.closest('.options-bar')
          || e.target.closest('#topFontPopover')
          || e.target.closest('#swatchTextFg')
        )) {
          keepInlineEditorOnBlur = true;
          setTimeout(() => { keepInlineEditorOnBlur = false; }, 450);
        }
      }, true);

      function captureInlineTextSelection() {
        const ta = $('inlineEditorTextarea');
        if (!ta || !state.editingLayerId) return;
        const start = ta.selectionStart || 0;
        const end = ta.selectionEnd || 0;
        if (end > start) {
          state.textSelection = { layerId: state.editingLayerId, start, end };
        } else {
          state.textSelection = null;
        }
        syncToolbarUI();
      }

      $('inlineEditorTextarea').addEventListener('focus', () => {
        if (state.editingLayerId && state.inlineCanvasEdit) {
          resetCaretBlink();
          render();
        }
      });
      $('inlineEditorTextarea').addEventListener('select', () => { captureInlineTextSelection(); if (state.inlineCanvasEdit) render(); });
      $('inlineEditorTextarea').addEventListener('keyup', () => { captureInlineTextSelection(); if (state.inlineCanvasEdit) { resetCaretBlink(); render(); } });
      $('inlineEditorTextarea').addEventListener('mouseup', () => { captureInlineTextSelection(); if (state.inlineCanvasEdit) render(); });
      $('inlineEditorTextarea').addEventListener('pointerup', () => { captureInlineTextSelection(); if (state.inlineCanvasEdit) render(); });
      document.addEventListener('selectionchange', () => {
        if (state.editingLayerId && state.inlineCanvasEdit && document.activeElement === $('inlineEditorTextarea')) {
          captureInlineTextSelection();
          render();
        }
      });
      $('inlineEditorTextarea').addEventListener('blur', (e) => {
        if (keepInlineEditorOnBlur) { keepInlineEditorOnBlur = false; return; }
        const rel = e.relatedTarget;
        if (rel && rel.closest && (rel.closest('.options-bar') || rel.closest('#topFontPopover') || rel.closest('#swatchTextFg'))) return;
        if (state.editingLayerId) closeInlineEditor(true);
      });
      $('inlineEditorTextarea').addEventListener('input', () => {
        const editor = $('inlineEditor'), ta = $('inlineEditorTextarea');
        const layer = state.layers.find(l => l.id === state.editingLayerId);
        if (layer && state.inlineCanvasEdit) {
          layer.text = ta.value;
          computeLayerLayout(layer, false);
          positionInlineEditorOverlay(layer);
          captureInlineTextSelection();
          resetCaretBlink();
          render();
        } else {
          editor.style.height = Math.max(editor.offsetHeight, ta.scrollHeight + 4) + 'px';
          captureInlineTextSelection();
        }
      });
      $('inlineEditorTextarea').addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); closeInlineEditor(false); return; }
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); closeInlineEditor(true); return; }

        if (state.editingLayerId && state.inlineCanvasEdit) {
          const ta = $('inlineEditorTextarea');
          const layer = state.layers.find(l => l.id === state.editingLayerId);
          if (layer && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            const editMap = buildLayoutEditMap(layer);
            if (editMap && editMap.lines.length > 1) {
              e.preventDefault();
              const activePos = (ta.selectionDirection === 'backward') ? ta.selectionStart : ta.selectionEnd;
              const curCaret = getCaretVisualPos(editMap, activePos);
              if (curCaret) {
                const nextLi = clamp(curCaret.lineIdx + (e.key === 'ArrowDown' ? 1 : -1), 0, editMap.lines.length - 1);
                const targetLine = editMap.lines[nextLi];
                const real = targetLine.glyphs.filter(g => g.srcIdx >= 0);
                let nextIdx;
                if (!real.length) {
                  nextIdx = targetLine.emptySrcIdx >= 0 ? targetLine.emptySrcIdx : editMap.rawText.length;
                } else if (curCaret.x <= real[0].x0) {
                  nextIdx = real[0].srcIdx;
                } else {
                  nextIdx = Math.min(editMap.rawText.length, real[real.length - 1].srcIdx + 1);
                  for (const g of real) {
                    if (curCaret.x <= (g.x0 + g.x1) / 2) { nextIdx = g.srcIdx; break; }
                  }
                }
                if (e.shiftKey) {
                  const anchor = state.inlineCaretAnchor != null ? state.inlineCaretAnchor : ta.selectionStart;
                  ta.setSelectionRange(Math.min(anchor, nextIdx), Math.max(anchor, nextIdx), nextIdx < anchor ? 'backward' : 'forward');
                } else {
                  ta.setSelectionRange(nextIdx, nextIdx);
                  state.inlineCaretAnchor = nextIdx;
                }
                captureInlineTextSelection();
                resetCaretBlink();
                render();
                return;
              }
            }
          }
          requestAnimationFrame(() => {
            if (state.editingLayerId && state.inlineCanvasEdit) {
              if (!e.shiftKey) state.inlineCaretAnchor = ta.selectionStart;
              captureInlineTextSelection();
              resetCaretBlink();
              render();
            }
          });
        }
      });

      $('btnExportPsd').addEventListener('click', () => { closeAllMenus(); openExportModal('single', 'psd', 'application/x-photoshop'); });

      if ($('btnCloseMobileDlModal')) $('btnCloseMobileDlModal').addEventListener('click', closeMobileDownloadModal);
      if ($('mobileDownloadModal')) {
        $('mobileDownloadModal').addEventListener('click', (e) => {
          if (e.target === $('mobileDownloadModal')) closeMobileDownloadModal();
        });
      }
      if ($('btnMobileDlShare')) {
        $('btnMobileDlShare').addEventListener('click', async () => {
          if (!activeMobileDl) return;
          const finalName = String($('inpMobileDlFilename')?.value || activeMobileDl.filename).trim().replace(/[\\/:*?"<>|]+/g, '_') || activeMobileDl.filename;
          const mime = activeMobileDl.blob.type || guessMimeFromFilename(finalName);
          try {
            const fileObj = new File([activeMobileDl.blob], finalName, { type: mime });
            await navigator.share({ files: [fileObj], title: finalName });
            closeMobileDownloadModal();
            showToast(`Archivo listo: ${finalName}`, 'success');
          } catch (err) {
            if (err && err.name === 'AbortError') return;
            showToast('No se pudo abrir el menú de compartir. Prueba «Descargar directo».', 'warn');
          }
        });
      }
      if ($('btnMobileDlDirect')) {
        $('btnMobileDlDirect').addEventListener('click', () => {
          if (!activeMobileDl) return;
          const finalName = String($('inpMobileDlFilename')?.value || activeMobileDl.filename).trim().replace(/[\\/:*?"<>|]+/g, '_') || activeMobileDl.filename;
          triggerAnchorDownload(activeMobileDl.blob, finalName, true);
          showToast(`Descarga iniciada: ${finalName}`, 'info');
        });
      }
      $('btnSaveProject').addEventListener('click', saveProjectJson);
      $('btnCloseSaveProjectModal').addEventListener('click', closeSaveProjectModal);
      $('btnCancelSaveProject').addEventListener('click', closeSaveProjectModal);
      $('saveProjectModal').addEventListener('click', (e) => { if (e.target === $('saveProjectModal')) closeSaveProjectModal(); });
      $('btnConfirmSaveProject').addEventListener('click', () => executeSaveProjectJson($('inpProjectFileName').value));
      $('inpProjectFileName').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); executeSaveProjectJson($('inpProjectFileName').value); }
        else if (e.key === 'Escape') { e.preventDefault(); closeSaveProjectModal(); }
      });
      function syncPanelToggleButtons() {
        const ws = $('mainWorkspace');
        const isMobile = window.innerWidth <= 960;
        const leftOpen = isMobile
          ? !!(ws && ws.classList.contains('mob-left-open'))
          : !$('sidebarLeft').classList.contains('collapsed');
        const rightOpen = isMobile
          ? !!(ws && ws.classList.contains('mob-right-open'))
          : !$('sidebarRight').classList.contains('collapsed');
        $('btnToggleLeft').classList.toggle('active', leftOpen);
        $('btnToggleLeft').setAttribute('data-tip', leftOpen ? 'Ocultar panel Typer' : 'Mostrar panel Typer');
        $('btnToggleRight').classList.toggle('active', rightOpen);
        $('btnToggleRight').setAttribute('data-tip', rightOpen ? 'Ocultar panel derecho' : 'Mostrar panel derecho');
      }
      function syncMobileSplitPanels(triggerResize = true) {
        const ws = $('mainWorkspace');
        if (!ws) return;
        const leftOpen = ws.classList.contains('mob-left-open');
        const rightOpen = ws.classList.contains('mob-right-open');
        $('sidebarLeft').classList.toggle('mobile-open', leftOpen);
        $('sidebarRight').classList.toggle('mobile-open', rightOpen);
        syncPanelToggleButtons();
        if (triggerResize) {
          requestAnimationFrame(() => { resizeCanvas(); });
          setTimeout(() => { resizeCanvas(); }, 60);
        }
      }
      function setMobilePanelOpen(side, isOpen) {
        const ws = $('mainWorkspace');
        if (!ws) return;
        const panel = side === 'left' ? $('sidebarLeft') : $('sidebarRight');
        if (panel) {
          panel.classList.remove('collapsed', 'floating');
          panel.style.left = ''; panel.style.top = ''; panel.style.height = '';
        }
        ws.classList.toggle(side === 'left' ? 'mob-left-open' : 'mob-right-open', !!isOpen);
        syncMobileSplitPanels(true);
      }
      function toggleMobilePanel(side) {
        const ws = $('mainWorkspace');
        if (!ws) return;
        const cls = side === 'left' ? 'mob-left-open' : 'mob-right-open';
        setMobilePanelOpen(side, !ws.classList.contains(cls));
      }
      function togglePanelVisibility(side) {
        if (window.innerWidth <= 960) {
          toggleMobilePanel(side);
          return;
        }
        const panel = side === 'left' ? $('sidebarLeft') : $('sidebarRight');
        const resizer = side === 'left' ? $('resizerLeft') : $('resizerRight');
        const btnFloat = side === 'left' ? $('btnFloatLeft') : $('btnFloatRight');
        if (!panel) return;
        if (panel.classList.contains('floating')) {
          panel.classList.remove('floating');
          panel.style.left = ''; panel.style.top = ''; panel.style.height = '';
          if (btnFloat) btnFloat.classList.remove('active');
        }
        const isCollapsed = panel.classList.toggle('collapsed');
        if (resizer) resizer.classList.toggle('hidden', isCollapsed);
        syncPanelToggleButtons();
        requestAnimationFrame(() => { resizeCanvas(); });
        setTimeout(() => { resizeCanvas(); }, 40);
      }
      function resetMobileSplitPanels() {
        const ws = $('mainWorkspace');
        if (!ws) return;
        if (ws.classList.contains('mob-left-open') || ws.classList.contains('mob-right-open')) {
          ws.classList.remove('mob-left-open', 'mob-right-open');
          $('sidebarLeft').classList.remove('mobile-open');
          $('sidebarRight').classList.remove('mobile-open');
          requestAnimationFrame(() => { resizeCanvas(); });
          setTimeout(() => { resizeCanvas(); }, 60);
        }
        syncPanelToggleButtons();
      }
      $('btnToggleLeft').addEventListener('click', () => togglePanelVisibility('left'));
      $('btnToggleRight').addEventListener('click', () => togglePanelVisibility('right'));
      syncPanelToggleButtons();
      function syncSafeAreaInsets() {
        const root = document.documentElement;
        let nativeTop = 0, nativeBottom = 0;
        try {
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;top:-9999px;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;';
          document.body.appendChild(probe);
          const cs = getComputedStyle(probe);
          nativeTop = parseFloat(cs.paddingTop) || 0;
          nativeBottom = parseFloat(cs.paddingBottom) || 0;
          probe.remove();
        } catch {}

        let jsTop = 0, jsBottom = 0;
        const ua = navigator.userAgent || '';
        const isMobileOS = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth <= 1180);
        const isInIframe = (() => { try { return window.parent && window.parent !== window; } catch { return true; } })();

        // 1) If native env() reports 0 inside a same-origin iframe (common in Android WebView / Tauri / Capacitor), read Zumi OCR parent's top/bottom inset!
        if ((nativeTop === 0 || nativeBottom === 0) && isInIframe) {
          try {
            const pDoc = window.parent.document;
            if (pDoc && pDoc.body) {
              const pProbe = pDoc.createElement('div');
              pProbe.style.cssText = 'position:fixed;top:-9999px;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;';
              pDoc.body.appendChild(pProbe);
              const pcs = window.parent.getComputedStyle(pProbe);
              const pEnvTop = parseFloat(pcs.paddingTop) || 0;
              const pEnvBot = parseFloat(pcs.paddingBottom) || 0;
              pProbe.remove();
              if (nativeTop === 0 && pEnvTop > 0) jsTop = pEnvTop;
              if (nativeBottom === 0 && pEnvBot > 0) jsBottom = pEnvBot;

              if (nativeTop === 0 && jsTop === 0) {
                const bodyPad = parseFloat(window.parent.getComputedStyle(pDoc.body).paddingTop) || 0;
                const htmlPad = parseFloat(window.parent.getComputedStyle(pDoc.documentElement).paddingTop) || 0;
                const pHeader = pDoc.querySelector('header, .topbar, .top-bar, .app-header, .navbar');
                const hdrTop = pHeader ? Math.round(pHeader.getBoundingClientRect().top) : 0;
                const candidate = Math.max(bodyPad, htmlPad, (hdrTop >= 14 && hdrTop <= 72) ? hdrTop : 0);
                if (candidate >= 14 && candidate <= 72) jsTop = candidate;
              }
              if (nativeBottom === 0 && jsBottom === 0) {
                const bodyPadB = parseFloat(window.parent.getComputedStyle(pDoc.body).paddingBottom) || 0;
                const htmlPadB = parseFloat(window.parent.getComputedStyle(pDoc.documentElement).paddingBottom) || 0;
                const candB = Math.max(bodyPadB, htmlPadB);
                if (candB >= 6 && candB <= 48) jsBottom = candB;
              }
            }
          } catch {}
        }

        // 2) Fallback when running fullscreen inside Android/iOS WebView/Tauri/Capacitor/PWA where env() still returns 0px
        const isMobileFullscreenApp = isMobileOS && (
          isInIframe ||
          /; wv\)/i.test(ua) ||
          (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
          !!window.Capacitor || !!window.__TAURI__ || !!window.__TAURI_INTERNALS__
        );
        if (isMobileFullscreenApp) {
          if (nativeTop === 0 && jsTop === 0) jsTop = 32;
          if (nativeBottom === 0 && jsBottom === 0) jsBottom = 14;
        }

        const prevTop = root.style.getPropertyValue('--js-safe-top');
        const prevBot = root.style.getPropertyValue('--js-safe-bottom');
        const nextTop = Math.round(jsTop) + 'px';
        const nextBot = Math.round(jsBottom) + 'px';
        if (prevTop !== nextTop || prevBot !== nextBot) {
          root.style.setProperty('--js-safe-top', nextTop);
          root.style.setProperty('--js-safe-bottom', nextBot);
          requestAnimationFrame(() => { if (typeof resizeCanvas === 'function') resizeCanvas(); });
        }
      }
      syncSafeAreaInsets();
      window.addEventListener('orientationchange', () => setTimeout(syncSafeAreaInsets, 140));
      window.addEventListener('resize', () => {
        syncSafeAreaInsets();
        if (window.innerWidth > 960) resetMobileSplitPanels();
        else syncPanelToggleButtons();
        const openMenu = document.querySelector('.menu-item.open');
        if (openMenu) positionOpenMenuDropdown(openMenu);
      });

      // Unified Script Editor live listeners (native Ctrl+A, Backspace, Paste!)
      (function wireUnifiedScriptEditor() {
        const ed = $('scriptUnifiedEditor');
        if (!ed) return;
        const syncCaretLine = () => {
          const pos = ed.selectionStart || 0;
          const idx = ed.value.slice(0, pos).split('\n').length - 1;
          if (idx !== state.activeLineIndex && idx >= 0 && idx < state.scriptLines.length) {
            state.activeLineIndex = idx;
            const item = state.scriptLines[idx];
            if (item && item.type === 'line') {
              const linked = state.layers.find(l => l.lineIndex === idx);
              if (linked) setSingleSelectedLayer(linked.id);
              else if (item.styleId) {
                const st = state.styles.find(x => x.id === item.styleId);
                if (st) { state.activeStyleId = st.id; state.toolStyle = resolveStyleWithTopLocks(st); }
              }
            }
            updateActiveScriptHeaderUI();
            syncToolbarUI();
            render();
          }
          updateScriptHighlightPosition();
        };
        ed.addEventListener('input', () => {
          isSyncingScriptEditor = true;
          syncScriptLinesFromEditorValue(ed.value);
          syncCaretLine();
          isSyncingScriptEditor = false;
        });
        ed.addEventListener('scroll', updateScriptHighlightPosition);
        ed.addEventListener('click', syncCaretLine);
        ed.addEventListener('keyup', syncCaretLine);
      })();

      $('btnClearAllScript').addEventListener('click', () => {
        if (!state.scriptLines.length) return;
        state.scriptLines = [];
        state.activeLineIndex = 0;
        renderScriptUI();
        render();
        scheduleSessionAutoSave();
        showToast('Guion vaciado por completo.', 'info');
      });

      // Menu & empty-state image deletion / open handlers
      $('btnMenuClosePage').addEventListener('click', () => { closeAllMenus(); if (state.pages.length) deletePageAt(state.activePageIndex); });
      $('btnMenuClearAllPages').addEventListener('click', async () => {
        closeAllMenus();
        if (!state.pages.length) return;
        const ok = await confirmStudioAction({
          title: 'Eliminar todas las imágenes',
          message: `Se cerrarán las ${state.pages.length} imágenes abiertas del lienzo. Tu última sesión guardada localmente seguirá intacta.`,
          confirmLabel: 'Eliminar todas',
          danger: true
        });
        if (ok) clearAllPages();
      });
      $('btnEmptyOpenPages').addEventListener('click', () => $('fileImageInput').click());
      $('btnEmptyOpenJson').addEventListener('click', () => $('btnOpenJsonModal').click());

      // ============================================================
      // CUSTOMIZABLE TYPER / CAPISHOT KEYBOARD SHORTCUTS SYSTEM
      // ============================================================
      const TYPER_SHORTCUT_DEFS = [
        { id: 'paste', label: 'Pegar (Typer)', ref: 'Win+Ctrl', def: 'Ctrl+Alt+B' },
        { id: 'apply', label: 'Aplicar estilo y texto (Typer)', ref: 'Win+Shift', def: 'Ctrl+Alt+J' },
        { id: 'align', label: 'Alinear / Re-centrar (Typer)', ref: 'Win+Alt', def: 'Ctrl+Alt+X' },
        { id: 'pasteIntoLayer', label: 'Pegar texto en la capa actual', ref: 'Win+Shift+V', def: 'Ctrl+Alt+Shift+J' },
        { id: 'nextLine', label: 'Línea siguiente', ref: 'Ctrl+Enter', def: 'Ctrl+Alt+Enter' },
        { id: 'prevLine', label: 'Línea anterior', ref: 'Ctrl+Tab', def: 'Ctrl+Alt+Shift+Enter' },
        { id: 'nextPage', label: 'Página siguiente', ref: 'Shift+X', def: 'Shift+X' },
        { id: 'prevPage', label: 'Página anterior', ref: 'Shift+Z', def: 'Shift+Z' },
        { id: 'fontInc', label: 'Aumentar tamaño de texto (Typer)', ref: 'Ctrl+Shift++', def: 'Ctrl+Alt+.' },
        { id: 'fontDec', label: 'Reducir tamaño de texto (Typer)', ref: 'Ctrl+Shift+-', def: 'Ctrl+Alt+,' },
        { id: 'toggleMultiBubble', label: 'Modo multiglobo (Typer)', ref: 'Ctrl+Alt+M', def: 'Ctrl+Alt+M' },
        { id: 'toggleRaw', label: 'Mostrar u ocultar RAW / limpieza', ref: 'Ctrl+H', def: 'Ctrl+Alt+Shift+H' }
      ];

      const TYPER_SETTINGS_STORAGE_KEY = 'zumi_typer_shortcuts_v1';
      function getDefaultTyperConfig() {
        const shortcuts = {};
        TYPER_SHORTCUT_DEFS.forEach(d => { shortcuts[d.id] = d.def; });
        return { shortcuts, autoAdvance: true, doubleClickEdit: true, fontStep: 2 };
      }
      function loadTyperConfig() {
        const base = getDefaultTyperConfig();
        try {
          const raw = JSON.parse(localStorage.getItem(TYPER_SETTINGS_STORAGE_KEY) || 'null');
          if (raw && typeof raw === 'object') {
            if (raw.shortcuts) Object.assign(base.shortcuts, raw.shortcuts);
            if (typeof raw.autoAdvance === 'boolean') base.autoAdvance = raw.autoAdvance;
            if (typeof raw.doubleClickEdit === 'boolean') base.doubleClickEdit = raw.doubleClickEdit;
            if (Number(raw.fontStep) >= 1) base.fontStep = clamp(Number(raw.fontStep), 1, 16);
          }
        } catch (_) {}
        return base;
      }
      let typerConfig = loadTyperConfig();
      let draftTyperConfig = null;
      let recordingShortcutId = null;

      function normalizeKeyEventToCombo(e) {
        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
        const parts = [];
        if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        let k = e.key;
        if (k === ' ') k = 'Space';
        else if (k === 'Enter') k = 'Enter';
        else if (k === 'Tab') k = 'Tab';
        else if (k.length === 1) k = k.toUpperCase();
        parts.push(k);
        return parts.join('+');
      }

      function syncQuickMultiBubblePill() {
        const pill = $('btnQuickMultiBubble');
        if (!pill) return;
        const isMb = state.textMode === 'multibubble';
        pill.textContent = isMb ? 'MB SÍ' : 'MB NO';
        pill.classList.toggle('active', isMb);
      }

      function toggleMultiBubbleModeQuick() {
        state.textMode = state.textMode === 'multibubble' ? 'bubble' : 'multibubble';
        if (state.activeTool !== 'text') setActiveTool('text');
        syncQuickMultiBubblePill();
        syncToolbarUI();
        showToast(state.textMode === 'multibubble' ? 'Modo Multiglobo activado (MB SÍ).' : 'Modo Texto globo normal (MB NO).', 'info');
      }

      $('btnQuickMultiBubble').addEventListener('click', toggleMultiBubbleModeQuick);

      function executeTyperAction(actionId) {
        if (actionId === 'paste') {
          const cur = state.scriptLines[state.activeLineIndex];
          if (cur && cur.type === 'line' && cur.ocrBox) {
            placeLineAtItsOcr(state.activeLineIndex);
          } else {
            $('btnPasteMode').click();
            showToast(state.pasteMode ? 'Modo Pegar activo: haz clic dentro del globo.' : 'Modo Pegar desactivado.', 'info');
          }
        } else if (actionId === 'apply') {
          const sel = getSelectedTextLayer();
          if (!sel) { showToast('Selecciona primero una capa de texto.', 'warn'); return; }
          const st = state.styles.find(x => x.id === state.activeStyleId);
          if (st) sel.style = resolveStyleWithTopLocks(st);
          else sel.style = JSON.parse(JSON.stringify(state.toolStyle));
          computeLayerLayout(sel, false);
          pushHistory('Aplicar estilo (Typer)');
          syncAllUI(); render();
          showToast('Estilo aplicado a la capa.', 'success');
        } else if (actionId === 'align') {
          $('btnRealignSelected').click();
        } else if (actionId === 'pasteIntoLayer') {
          const sel = getSelectedTextLayer();
          const cur = state.scriptLines[state.activeLineIndex];
          if (!sel || !cur || cur.type !== 'line') { showToast('Selecciona una capa de texto y una línea válida.', 'warn'); return; }
          sel.text = cur.text;
          sel.lineIndex = state.activeLineIndex;
          computeLayerLayout(sel, false);
          if (typerConfig.autoAdvance) advanceToNextDialogueLine();
          pushHistory('Pegar texto en capa actual');
          syncAllUI(); render();
          showToast('Texto reemplazado en la capa actual.', 'success');
        } else if (actionId === 'nextLine') {
          $('btnNextLine').click();
        } else if (actionId === 'prevLine') {
          $('btnPrevLine').click();
        } else if (actionId === 'nextPage') {
          if (state.activePageIndex + 1 < state.pages.length) switchToPage(state.activePageIndex + 1);
        } else if (actionId === 'prevPage') {
          if (state.activePageIndex > 0) switchToPage(state.activePageIndex - 1);
        } else if (actionId === 'fontInc' || actionId === 'fontDec') {
          const delta = (actionId === 'fontInc' ? 1 : -1) * (typerConfig.fontStep || 2);
          const curS = getEditableStyleTarget();
          const nextSize = clamp((Number(curS.fontSize) || 28) + delta, 4, 240);
          updateStyleProp('autoFit', false);
          updateStyleProp('fontSize', nextSize, false, `Tamaño ${nextSize}pt`);
        } else if (actionId === 'toggleMultiBubble') {
          toggleMultiBubbleModeQuick();
        } else if (actionId === 'toggleRaw') {
          toggleRawOverlay();
        }
      }

      function renderShortcutsTable() {
        const tbody = $('shortcutsTableBody');
        if (!tbody || !draftTyperConfig) return;
        tbody.innerHTML = '';
        TYPER_SHORTCUT_DEFS.forEach(def => {
          const tr = document.createElement('tr');
          const curCombo = draftTyperConfig.shortcuts[def.id] || '';
          const isRec = recordingShortcutId === def.id;
          tr.innerHTML = `
            <td>${escapeHtml(def.label)}</td>
            <td class="shortcut-ref">${escapeHtml(def.ref)}</td>
            <td style="text-align:center;">
              <button type="button" class="shortcut-key-btn${isRec ? ' recording' : ''}" data-sc-id="${def.id}">
                ${isRec ? 'Pulsa teclas…' : escapeHtml(curCombo || 'Sin asignar')}
              </button>
            </td>
          `;
          tr.querySelector('.shortcut-key-btn').addEventListener('click', () => {
            recordingShortcutId = isRec ? null : def.id;
            renderShortcutsTable();
          });
          tbody.appendChild(tr);
        });
      }

      function openTyperSettingsModal() {
        closeAllMenus();
        draftTyperConfig = JSON.parse(JSON.stringify(typerConfig));
        recordingShortcutId = null;
        $('chkSettingAutoAdvance').checked = !!draftTyperConfig.autoAdvance;
        $('chkSettingDoubleClickEdit').checked = !!draftTyperConfig.doubleClickEdit;
        $('inpSettingFontStep').value = draftTyperConfig.fontStep || 2;
        $('tabSettingsShortcuts').classList.add('active');
        $('tabSettingsGeneral').classList.remove('active');
        $('paneSettingsShortcuts').style.display = 'block';
        $('paneSettingsGeneral').style.display = 'none';
        renderShortcutsTable();
        $('typerSettingsModal').classList.add('open');
      }
      function closeTyperSettingsModal() {
        recordingShortcutId = null;
        $('typerSettingsModal').classList.remove('open');
      }

      $('btnOpenTyperSettings').addEventListener('click', openTyperSettingsModal);
      $('btnMenuTyperSettings').addEventListener('click', openTyperSettingsModal);
      $('btnCloseTyperSettings').addEventListener('click', closeTyperSettingsModal);
      $('btnCancelTyperSettings').addEventListener('click', closeTyperSettingsModal);
      $('typerSettingsModal').addEventListener('click', (e) => { if (e.target === $('typerSettingsModal')) closeTyperSettingsModal(); });

      [$('tabSettingsShortcuts'), $('tabSettingsGeneral')].forEach(btn => {
        btn.addEventListener('click', () => {
          const isSc = btn.dataset.stab === 'shortcuts';
          $('tabSettingsShortcuts').classList.toggle('active', isSc);
          $('tabSettingsGeneral').classList.toggle('active', !isSc);
          $('paneSettingsShortcuts').style.display = isSc ? 'block' : 'none';
          $('paneSettingsGeneral').style.display = isSc ? 'none' : 'block';
        });
      });

      $('btnResetShortcuts').addEventListener('click', () => {
        draftTyperConfig = getDefaultTyperConfig();
        recordingShortcutId = null;
        $('chkSettingAutoAdvance').checked = draftTyperConfig.autoAdvance;
        $('chkSettingDoubleClickEdit').checked = draftTyperConfig.doubleClickEdit;
        $('inpSettingFontStep').value = draftTyperConfig.fontStep;
        renderShortcutsTable();
        showToast('Atajos restaurados a valores predeterminados.', 'info');
      });

      $('btnSaveTyperSettings').addEventListener('click', () => {
        draftTyperConfig.autoAdvance = $('chkSettingAutoAdvance').checked;
        draftTyperConfig.doubleClickEdit = $('chkSettingDoubleClickEdit').checked;
        draftTyperConfig.fontStep = clamp(Number($('inpSettingFontStep').value) || 2, 1, 16);
        typerConfig = draftTyperConfig;
        try { localStorage.setItem(TYPER_SETTINGS_STORAGE_KEY, JSON.stringify(typerConfig)); } catch (_) {}
        closeTyperSettingsModal();
        showToast('Ajustes y atajos de Typer guardados.', 'success');
      });

      window.addEventListener('keydown', (e) => {
        // Shortcut capture mode inside Ajustes de Typer modal
        if ($('typerSettingsModal').classList.contains('open') && recordingShortcutId) {
          e.preventDefault(); e.stopPropagation();
          if (e.key === 'Escape') { recordingShortcutId = null; renderShortcutsTable(); return; }
          if (e.key === 'Backspace' || e.key === 'Delete') {
            draftTyperConfig.shortcuts[recordingShortcutId] = '';
            recordingShortcutId = null; renderShortcutsTable(); return;
          }
          const combo = normalizeKeyEventToCombo(e);
          if (combo) {
            draftTyperConfig.shortcuts[recordingShortcutId] = combo;
            recordingShortcutId = null; renderShortcutsTable();
          }
          return;
        }

        const activeEl = document.activeElement;
        const tag = (activeEl && activeEl.tagName || '').toLowerCase();
        const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (activeEl && activeEl.isContentEditable);

        // Customizable Typer shortcuts (Ctrl+Alt combos work even while typing in the script!)
        const pressedCombo = normalizeKeyEventToCombo(e);
        if (pressedCombo) {
          const isSafeGlobal = (e.ctrlKey || e.metaKey) && e.altKey;
          if (!isTyping || isSafeGlobal) {
            for (const def of TYPER_SHORTCUT_DEFS) {
              const bound = typerConfig.shortcuts[def.id];
              if (bound && bound.toLowerCase() === pressedCombo.toLowerCase()) {
                e.preventDefault();
                executeTyperAction(def.id);
                return;
              }
            }
          }
        }

        if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'h' && activeEl === $('scriptUnifiedEditor')) {
          e.preventDefault();
          toggleScriptFindBar(true);
          return;
        }
        if (e.key === 'Escape') {
          closeAllMenus();
          if ($('confirmActionModal').classList.contains('open')) { closeConfirmActionModal(false); return; }
          if ($('topFontPopover').classList.contains('open')) toggleTopFontPopover(false);
          if ($('fxPopover').classList.contains('open')) { $('fxPopover').classList.remove('open'); syncToolbarUI(); }
          if ($('typerSettingsModal').classList.contains('open')) closeTyperSettingsModal();
          if ($('layerContextMenu').classList.contains('open')) closeLayerContextMenu();
          if ($('duplicateIntoModal').classList.contains('open')) closeDuplicateIntoModal();
          if ($('saveProjectModal').classList.contains('open')) closeSaveProjectModal();
        }
        if (e.code === 'Space' && !isTyping) { e.preventDefault(); state.spacePressed = true; canvas.style.cursor = 'grab'; return; }
        if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const k = e.key.toLowerCase();
          if (k === 'v') { e.preventDefault(); setActiveTool('select'); return; }
          if (k === 't') { e.preventDefault(); setActiveTool('text'); return; }
          if (k === 'e') { e.preventDefault(); setActiveTool('mask'); return; }
          if (k === 'x' && state.activeTool === 'mask') {
            e.preventDefault();
            state.maskBrushMode = state.maskBrushMode === 'erase' ? 'restore' : 'erase';
            syncToolbarUI(); render(); return;
          }
          if (e.key === '[' && state.activeTool === 'mask') {
            e.preventDefault();
            state.maskBrushSize = clamp((state.maskBrushSize || 28) - (state.maskBrushSize > 30 ? 6 : 3), 4, 160);
            syncToolbarUI(); render(); return;
          }
          if (e.key === ']' && state.activeTool === 'mask') {
            e.preventDefault();
            state.maskBrushSize = clamp((state.maskBrushSize || 28) + (state.maskBrushSize >= 30 ? 6 : 3), 4, 160);
            syncToolbarUI(); render(); return;
          }
          if (k === 'p') { e.preventDefault(); setRightTab('transform', true); return; }
          if (k === 'h') { e.preventDefault(); setActiveTool('hand'); return; }
          if (k === 'z') { e.preventDefault(); setActiveTool('zoom'); return; }
          if (k === 'r') { e.preventDefault(); toggleRawOverlay(); return; }
        }
        if ((e.ctrlKey || e.metaKey) && !isTyping) {
          const k = e.key.toLowerCase();
          if (k === 'z' && e.shiftKey) { e.preventDefault(); restoreHistory(state.historyIndex + 1); return; }
          if (k === 'z') { e.preventDefault(); restoreHistory(state.historyIndex - 1); return; }
          if (k === 'j' && !e.shiftKey) { e.preventDefault(); duplicateSelectedLayerAction(); return; }
          if (k === 'c' && e.shiftKey) {
            if (getSelectedTextLayer()) { e.preventDefault(); copyLayerStyleAction(); return; }
          }
          if (k === 'v' && e.shiftKey) {
            if (state.layerStyleClipboard && getSelectedLayers().some(l => !isWatermarkLayer(l))) {
              e.preventDefault(); pasteLayerStyleAction(); return;
            }
          }
          if (k === 'c' && !e.shiftKey) {
            const winSel = window.getSelection ? String(window.getSelection() || '') : '';
            if (!winSel && getSelectedLayers().length > 0) { e.preventDefault(); copySelectedLayersToClipboard(); return; }
          }
          if (k === 'v' && !e.shiftKey && state.layerClipboard && state.layerClipboard.length > 0) {
            e.preventDefault(); pasteLayersFromClipboard(); return;
          }
          if (k === 'y') { e.preventDefault(); restoreHistory(state.historyIndex + 1); return; }
          if (k === 'o') { e.preventDefault(); $('fileImageInput').click(); return; }
          if (k === 's') { e.preventDefault(); saveProjectJson(); return; }
          if (k === 'e' && e.shiftKey) { e.preventDefault(); $('btnExportJpg').click(); return; }
          if (k === 'e') { e.preventDefault(); exportPsd(); return; }
          if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomCentered(1.18); return; }
          if (e.key === '-') { e.preventDefault(); zoomCentered(1 / 1.18); return; }
          if (e.key === '0') { e.preventDefault(); fitCanvasToStage(); return; }
          if (e.key === '1') { e.preventDefault(); $('btnZoom100').click(); return; }
        }
        if (isTyping) return;
        const pageJump = Math.max(160, stage.clientHeight * 0.72);
        if (e.key === 'PageDown') { e.preventDefault(); state.panY -= pageJump; clampPan(); render(); return; }
        if (e.key === 'PageUp') { e.preventDefault(); state.panY += pageJump; clampPan(); render(); return; }
        if (e.key === 'Home') { e.preventDefault(); state.panY = 36; clampPan(); render(); return; }
        if (e.key === 'End') { e.preventDefault(); state.panY = stage.clientHeight - state.imgHeight * state.zoom - 40; clampPan(); render(); return; }

        const selTargets = getSelectedLayers().filter(l => !l.locked);
        const sel = getSelectedLayer();
        if (sel && selTargets.length) {
          const step = e.shiftKey ? 10 : 1;
          const clampAnyWm = () => selTargets.forEach(l => { if (isWatermarkLayer(l)) commitWatermarkPosition(l); });
          if (e.key === 'ArrowLeft') { e.preventDefault(); selTargets.forEach(l => l.offsetX -= step); clampAnyWm(); syncToolbarUI(); render(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); selTargets.forEach(l => l.offsetX += step); clampAnyWm(); syncToolbarUI(); render(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); selTargets.forEach(l => l.offsetY -= step); clampAnyWm(); syncToolbarUI(); render(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); selTargets.forEach(l => l.offsetY += step); clampAnyWm(); syncToolbarUI(); render(); }
          else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const delIds = new Set(selTargets.map(l => l.id)); state.layers = state.layers.filter(l => !delIds.has(l.id)); setSingleSelectedLayer(null); pushHistory(selTargets.length > 1 ? `Eliminar ${selTargets.length} capas` : 'Eliminar capa'); syncAllUI(); render(); }
        } else {
          const panStep = e.shiftKey ? 240 : 85;
          if (e.key === 'ArrowDown') { e.preventDefault(); state.panY -= panStep; clampPan(); render(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); state.panY += panStep; clampPan(); render(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); state.panX -= panStep; clampPan(); render(); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); state.panX += panStep; clampPan(); render(); }
        }
      });
      window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') { state.spacePressed = false; if (!state.isPanning) updateCanvasCursorForTool(e.altKey); }
        else if (e.key === 'Alt' && state.activeTool === 'zoom') updateCanvasCursorForTool(false);
        else if (e.key === 'Alt' && state.activeTool === 'mask') { state.maskAltPressed = false; render(); }
      });
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Alt' && state.activeTool === 'zoom') updateCanvasCursorForTool(true);
        else if (e.key === 'Alt' && state.activeTool === 'mask') { state.maskAltPressed = true; render(); }
      });

      stage.addEventListener('dragover', (e) => e.preventDefault());
      stage.addEventListener('drop', async (e) => {
        e.preventDefault();
        const imgFiles = [], jsonFiles = [];
        for (const f of [...(e.dataTransfer.files || [])]) {
          if (f.type.startsWith('image/')) imgFiles.push(f);
          else if (f.name.endsWith('.json')) jsonFiles.push(f);
        }
        if (imgFiles.length) {
          const dt = new DataTransfer(); imgFiles.forEach(f => dt.items.add(f));
          $('fileImageInput').files = dt.files; $('fileImageInput').dispatchEvent(new Event('change'));
        }
        for (const jf of jsonFiles) {
          try {
            const rawText = await jf.text();
            const maybeObj = JSON.parse(rawText);
            if (maybeObj && maybeObj.app === 'ZumiTyper' && (Array.isArray(maybeObj.layers) || Array.isArray(maybeObj.pages))) {
              const dt = new DataTransfer();
              dt.items.add(jf);
              $('fileProjectInput').files = dt.files;
              $('fileProjectInput').dispatchEvent(new Event('change'));
              continue;
            }
            const parsedDrop = normalizeOcrJson(rawText);
            if (parsedDrop && parsedDrop.multiPage) loadMultiPageOcrResult(parsedDrop, true);
            else loadOcrItems(parsedDrop, true);
          } catch (_) { showToast('No se pudo leer el JSON soltado.', 'error'); }
        }
      });

      window.addEventListener('resize', resizeCanvas);

      // Flush session auto-save on tab hide / page unload + unified script edits
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && !isUntouchedDemoSession()) {
          saveSessionToIndexedDB({ manual: false });
        }
      });
      window.addEventListener('pagehide', () => {
        if (!isUntouchedDemoSession()) saveSessionToIndexedDB({ manual: false });
      });
      if ($('scriptUnifiedEditor')) {
        $('scriptUnifiedEditor').addEventListener('input', () => scheduleSessionAutoSave(1800));
      }

      // ============================================================
      // OPTION 3: COMPLETE DROP-IN ZUMI_OCR BRIDGE (puente-typer.js)
      // Compatible with Web tab, Tauri Desktop iframe overlay, clean images,
      // optional RAW images, coordinates, and live prefix synchronization.
      // ============================================================
      (function initZumiOcrBridge() {
        const token = new URLSearchParams(location.hash.slice(1)).get('zumi-token') || '';
        const hostWin = window.opener || (window.parent !== window ? window.parent : null);
        const isEmbeddedFrame = window.parent !== window;

        if (token && isEmbeddedFrame && $('btnBackToZumiOcr')) {
          $('btnBackToZumiOcr').hidden = false;
          $('btnBackToZumiOcr').addEventListener('click', () => {
            if (hostWin) hostWin.postMessage({ type: 'zumi-typer-hide', token }, '*');
          });
        }
        if (!token || !hostWin) return;

        // Optional native download bridge if host (Zumi OCR / Tauri Android) handles 'zumi-typer-download'
        const pendingHostDownloads = new Map();
        window.__zumiHostDownload = async (blob, filename, mimeType) => {
          if (!hostWin || hostWin.closed) return false;
          const requestId = uid('dl');
          const buffer = await blob.arrayBuffer();
          return new Promise((resolve) => {
            const timer = setTimeout(() => {
              pendingHostDownloads.delete(requestId);
              resolve(false);
            }, 15000);
            pendingHostDownloads.set(requestId, (ok) => {
              clearTimeout(timer);
              pendingHostDownloads.delete(requestId);
              resolve(!!ok);
            });
            try {
              hostWin.postMessage({
                type: 'zumi-typer-download',
                token,
                requestId,
                filename,
                mimeType,
                buffer
              }, '*', [buffer]);
            } catch (_) {
              clearTimeout(timer);
              pendingHostDownloads.delete(requestId);
              resolve(false);
            }
          });
        };

        // Show live bridge badge & prefix sync buttons
        if ($('badgeZumiOcrLink')) $('badgeZumiOcrLink').hidden = false;
        if ($('btnSyncPrefixesOcr')) $('btnSyncPrefixesOcr').hidden = false;
        if ($('sepSyncPrefixesOcr')) $('sepSyncPrefixesOcr').hidden = false;
        if ($('btnMenuSyncPrefixesOcr')) $('btnMenuSyncPrefixesOcr').hidden = false;

        function syncPrefixesToZumiOcr() {
          if (!hostWin || hostWin.closed) {
            showToast('Abre Zumi Typer desde Zumi OCR para sincronizar prefijos.', 'warn');
            return;
          }
          const activeStyle = state.styles.find(s => s.id === state.activeStyleId);
          const targetFolder = state.styleFolders.find(f => f.id === activeStyle?.folderId)
            || state.styleFolders.find(f => state.styles.some(s => s.folderId === f.id))
            || state.styleFolders[0];
          const folderStyles = targetFolder ? state.styles.filter(s => s.folderId === targetFolder.id) : state.styles;
          const stylesToSync = folderStyles.length ? folderStyles : state.styles;

          const seenNames = new Set();
          const prefixes = [];
          for (const s of stylesToSync) {
            const rawList = Array.isArray(s.prefixes) && s.prefixes.length ? s.prefixes : (s.prefix ? [s.prefix] : []);
            for (const item of rawList) {
              const code = String(item || '').trim();
              if (!code) continue;
              let name = (s.name || code).trim();
              if (seenNames.has(name.toLocaleLowerCase())) name += ' · ' + code;
              seenNames.add(name.toLocaleLowerCase());
              prefixes.push({ id: `${s.id}_${code}`, name, code });
            }
          }
          if (!prefixes.length) {
            showToast('La carpeta activa no tiene estilos con prefijos para enviar.', 'warn');
            return;
          }
          hostWin.postMessage({
            type: 'zumi-typer-prefixes',
            token,
            prefixes,
            folderName: targetFolder ? targetFolder.name : 'Zumi Typer'
          }, '*');
        }

        if ($('btnSyncPrefixesOcr')) $('btnSyncPrefixesOcr').addEventListener('click', syncPrefixesToZumiOcr);
        if ($('btnMenuSyncPrefixesOcr')) $('btnMenuSyncPrefixesOcr').addEventListener('click', () => { closeAllMenus(); syncPrefixesToZumiOcr(); });

        async function incomingEntryToBlob(item) {
          if (!item) return null;
          if (item.blob instanceof Blob) return item.blob;
          if (item.buffer instanceof ArrayBuffer) return new Blob([item.buffer], { type: item.type || 'image/jpeg' });
          if (ArrayBuffer.isView(item.buffer)) return new Blob([item.buffer], { type: item.type || 'image/jpeg' });
          if (typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:')) {
            const res = await fetch(item.dataUrl);
            return await res.blob();
          }
          return null;
        }

        const stemOf = (n) => String(n || '').replace(/\.[^.]+$/, '').toLowerCase().trim();
        const numOf = (n) => extractPageNumberFromFilename(n);

        window.addEventListener('message', async (ev) => {
          if (ev.source !== hostWin || ev.data?.token !== token) return;
          const m = ev.data;

          if (m.type === 'zumi-typer-download-result' && m.requestId && pendingHostDownloads.has(m.requestId)) {
            const cb = pendingHostDownloads.get(m.requestId);
            cb(!!m.ok);
            return;
          }

          if (m.type === 'zumi-typer-prefixes-result') {
            showToast(m.ok ? 'Prefijos actualizados en Zumi OCR.' : (m.error || 'No se pudieron actualizar los prefijos en Zumi OCR.'), m.ok ? 'success' : 'error');
            return;
          }

          if (m.type === 'zumi-typer-project' && m.data && Array.isArray(m.data.pages)) {
            try {
              if ($('sessionResumeBar')) $('sessionResumeBar').hidden = true;
              if (m.data.name) state.chapterName = String(m.data.name).trim();

              const incomingPages = [];
              const imgMap = new Map();
              const imgList = [];
              if (Array.isArray(m.data.images)) {
                for (const item of m.data.images) {
                  const blob = await incomingEntryToBlob(item);
                  if (!blob) continue;
                  const fname = item.name || `page_${imgList.length + 1}.jpg`;
                  const loaded = await loadImageFileToCanvas(new File([blob], fname, { type: item.type || blob.type || 'image/jpeg' }));
                  loaded.sourceBlob = blob;
                  imgMap.set(fname.toLowerCase(), loaded);
                  imgMap.set(stemOf(fname), loaded);
                  imgList.push(loaded);
                }
              }

              const rawList = [];
              const rawSource = Array.isArray(m.data.rawImages) ? m.data.rawImages : (Array.isArray(m.data.raws) ? m.data.raws : []);
              for (const item of rawSource) {
                const blob = await incomingEntryToBlob(item);
                if (!blob) continue;
                const fname = item.name || `raw_${rawList.length + 1}.jpg`;
                const loaded = await loadImageFileToCanvas(new File([blob], fname, { type: item.type || blob.type || 'image/jpeg' }));
                loaded.sourceBlob = blob;
                rawList.push(loaded);
              }

              const findMatchingRaw = (pageFilename, idx) => {
                if (!rawList.length) return null;
                const pStem = stemOf(pageFilename);
                const pNum = numOf(pageFilename);
                return rawList.find(r => stemOf(r.name) === pStem)
                  || (pNum !== null ? rawList.find(r => numOf(r.name) === pNum) : null)
                  || rawList[idx]
                  || null;
              };

              if (imgList.length > 0) {
                const usedImg = new Set();
                m.data.pages.forEach((p, idx) => {
                  const pName = String(p.filename || p.name || '');
                  const pNum = extractPageNumberFromFilename(pName);
                  const found = imgMap.get(pName.toLowerCase()) || imgMap.get(stemOf(pName)) || (pNum !== null ? imgList.find(im => !usedImg.has(im) && extractPageNumberFromFilename(im.name) === pNum) : null) || imgList[idx] || null;
                  if (found) {
                    usedImg.add(found);
                    const matchedRaw = findMatchingRaw(found.name, idx);
                    incomingPages.push({
                      id: uid('page'),
                      name: found.name,
                      imgWidth: found.width,
                      imgHeight: found.height,
                      bgCanvas: found.canvas,
                      bgImageData: found.canvas.getContext('2d').getImageData(0, 0, found.width, found.height),
                      rawCanvas: matchedRaw ? matchedRaw.canvas : null,
                      _sourceBgBlob: found.sourceBlob || null,
                      _sourceRawBlob: matchedRaw ? (matchedRaw.sourceBlob || null) : null,
                      layers: [], history: [], historyIndex: -1
                    });
                  }
                });
                // Append any extra images not explicitly referenced in pages[]
                imgList.forEach((found, idx) => {
                  if (usedImg.has(found)) return;
                  const matchedRaw = findMatchingRaw(found.name, idx);
                  incomingPages.push({
                    id: uid('page'),
                    name: found.name,
                    imgWidth: found.width,
                    imgHeight: found.height,
                    bgCanvas: found.canvas,
                    bgImageData: found.canvas.getContext('2d').getImageData(0, 0, found.width, found.height),
                    rawCanvas: matchedRaw ? matchedRaw.canvas : null,
                    _sourceBgBlob: found.sourceBlob || null,
                    _sourceRawBlob: matchedRaw ? (matchedRaw.sourceBlob || null) : null,
                    layers: [], history: [], historyIndex: -1
                  });
                });
                if (incomingPages.length) {
                  state.pages = incomingPages;
                  state.activePageIndex = -1;
                  switchToPage(0);
                  if (state.pendingProjectPages && state.pendingProjectPages.length) {
                    await applyPendingProjectToLoadedPages(false);
                  }
                }
              } else if (rawList.length > 0 && state.pages.length > 0) {
                // Attach RAWs to already-loaded pages
                state.pages.forEach((pg, idx) => {
                  const matchedRaw = findMatchingRaw(pg.name, idx);
                  if (matchedRaw) {
                    pg.rawCanvas = matchedRaw.canvas;
                    pg._sourceRawBlob = matchedRaw.sourceBlob || null;
                  }
                });
                state.rawCanvas = state.pages[state.activePageIndex]?.rawCanvas || null;
              }

              const parsed = normalizeOcrJson(m.data);
              const shouldAutoPlace = m.data.autoPlace !== false && (incomingPages.length > 0 || !isUntouchedDemoSession());
              if (parsed.multiPage) loadMultiPageOcrResult(parsed, shouldAutoPlace);
              else loadOcrItems(parsed, shouldAutoPlace);

              hostWin.postMessage({
                type: 'zumi-typer-project-result',
                token,
                requestId: m.requestId,
                ok: true,
                pages: m.data.pages.length,
                images: incomingPages.length
              }, '*');

              const parts = [`${m.data.pages.length} págs OCR`];
              if (incomingPages.length) parts.push(`${incomingPages.length} imágenes`);
              if (rawList.length) parts.push(`${rawList.length} RAWs`);
              showToast(`Recibido desde Zumi OCR: ${parts.join(' · ')}.`, 'success');
              scheduleSessionAutoSave(800);
            } catch (err) {
              hostWin.postMessage({
                type: 'zumi-typer-project-result',
                token,
                requestId: m.requestId,
                ok: false,
                error: err.message || 'No se pudo procesar el lote desde Zumi OCR.'
              }, '*');
              showToast('Error al recibir lote desde Zumi OCR: ' + (err.message || err), 'error');
            }
          }
        });

        hostWin.postMessage({ type: 'zumi-typer-ready', token }, '*');
      })();

      // Bootstrap
      loadStylesFromStorage();
      initWatermarkLibrary();
      renderFxPatternsUI();
      renderFxAslGrid();
      initPcFontsOnStartup();
      loadSavedFontsFromIndexedDB();
      if (window.lucide) window.lucide.createIcons();
      const startApp = () => {
        resizeCanvas();
        clearActiveCanvasState();
        renderBottomQuickStylesBar();
        checkSavedSessionOnStartup();
      };
      if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 700))]).then(startApp);
      else startApp();
    