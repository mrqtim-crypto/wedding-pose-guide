(function () {
  const ACCESS_PIN = '0310';
  const SESSION_KEY = 'wedding_pose_unlocked_v1';
  const FAV_KEY = 'wedding_pose_favorites_v1';

  const CAT_LABELS = {
    bride: '👰 新娘',
    groom: '🤵 新郎',
    couple: '💑 雙人',
    group: '👨‍👩‍👧‍👦 親友合照',
    fun: '🎉 趣味搞怪'
  };

  const CAT_ICONS = {
    bride: '👰',
    groom: '🤵',
    couple: '💑',
    group: '👨‍👩‍👧‍👦',
    fun: '🎉'
  };

  let pinBuffer = '';
  let currentCat = 'all';
  let currentSearch = '';
  let onlyIllustrated = false;
  let currentOracleCat = 'all';
  let currentTpCat = 'street';
  let currentTpIndex = 0;
  let currentFilteredList = [...POSES_DATA];
  let currentModalIndex = 0;
  let favorites = loadFavorites();

  // DOM Elements
  const lockScreen = document.getElementById('lockScreen');
  const appShell = document.getElementById('appShell');
  const pinDots = document.getElementById('pinDots');
  const pinError = document.getElementById('pinError');
  const lockBtn = document.getElementById('lockBtn');
  const refreshAppBtn = document.getElementById('refreshAppBtn');

  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const poseGrid = document.getElementById('poseGrid');
  const emptySearchState = document.getElementById('emptySearchState');
  const resultCountText = document.getElementById('resultCountText');
  const resetFilterBtn = document.getElementById('resetFilterBtn');
  const onlyIllustratedBtn = document.getElementById('onlyIllustratedBtn');
  const quickRandomBtn = document.getElementById('quickRandomBtn');

  const oracleCatBar = document.getElementById('oracleCatBar');
  const oracleResult = document.getElementById('oracleResult');
  const drawPoseBtn = document.getElementById('drawPoseBtn');
  const cueList = document.getElementById('cueList');

  const tpCatBar = document.getElementById('tpCatBar');
  const tpTag = document.getElementById('tpTag');
  const tpCounter = document.getElementById('tpCounter');
  const tpTitle = document.getElementById('tpTitle');
  const tpScript = document.getElementById('tpScript');
  const tpFollowup = document.getElementById('tpFollowup');
  const tpPrevBtn = document.getElementById('tpPrevBtn');
  const tpRandBtn = document.getElementById('tpRandBtn');
  const tpNextBtn = document.getElementById('tpNextBtn');

  const favGrid = document.getElementById('favGrid');
  const emptyFavState = document.getElementById('emptyFavState');
  const favSubtitle = document.getElementById('favSubtitle');
  const favBadge = document.getElementById('favBadge');
  const copyFavBtn = document.getElementById('copyFavBtn');
  const clearFavBtn = document.getElementById('clearFavBtn');
  const goGalleryBtn = document.getElementById('goGalleryBtn');

  const poseModal = document.getElementById('poseModal');
  const modalMeta = document.getElementById('modalMeta');
  const modalImgWrap = document.getElementById('modalImgWrap');
  const modalImg = document.getElementById('modalImg');
  const modalTitle = document.getElementById('modalTitle');
  const modalTags = document.getElementById('modalTags');
  const modalCue = document.getElementById('modalCue');
  const modalHowTo = document.getElementById('modalHowTo');
  const modalTip = document.getElementById('modalTip');
  const modalFavBtn = document.getElementById('modalFavBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const prevPoseBtn = document.getElementById('prevPoseBtn');
  const nextPoseBtn = document.getElementById('nextPoseBtn');
  const toastEl = document.getElementById('toast');

  // ==================== 密碼鎖邏輯 ====================
  function initLock() {
    if (sessionStorage.getItem(SESSION_KEY) === '1') {
      unlockApp();
    } else {
      lockScreen.classList.remove('hidden');
      appShell.classList.add('hidden');
    }
  }

  function unlockApp() {
    sessionStorage.setItem(SESSION_KEY, '1');
    lockScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
  }

  function updatePinDots() {
    const dots = pinDots.querySelectorAll('.pin-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < pinBuffer.length);
    });
  }

  function handlePinKey(key) {
    pinError.textContent = '';
    if (key === 'clear') {
      pinBuffer = '';
      updatePinDots();
      return;
    }
    if (key === 'back') {
      pinBuffer = pinBuffer.slice(0, -1);
      updatePinDots();
      return;
    }
    if (pinBuffer.length >= 4) return;
    pinBuffer += key;
    updatePinDots();

    if (pinBuffer.length === 4) {
      if (pinBuffer === ACCESS_PIN) {
        setTimeout(() => {
          pinBuffer = '';
          updatePinDots();
          unlockApp();
        }, 140);
      } else {
        pinError.textContent = '密碼錯誤，請再試一次';
        pinDots.classList.add('shake');
        setTimeout(() => {
          pinDots.classList.remove('shake');
          pinBuffer = '';
          updatePinDots();
        }, 420);
      }
    }
  }

  document.querySelectorAll('.key-btn').forEach(btn => {
    btn.addEventListener('click', () => handlePinKey(btn.dataset.key));
  });

  document.addEventListener('keydown', (e) => {
    if (!lockScreen.classList.contains('hidden')) {
      if (/^[0-9]$/.test(e.key)) handlePinKey(e.key);
      else if (e.key === 'Backspace') handlePinKey('back');
      else if (e.key === 'Escape') handlePinKey('clear');
    } else if (!poseModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowLeft') stepModal(-1);
      else if (e.key === 'ArrowRight') stepModal(1);
    }
  });

  lockBtn.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    pinBuffer = '';
    updatePinDots();
    pinError.textContent = '';
    appShell.classList.add('hidden');
    lockScreen.classList.remove('hidden');
  });

  // 一鍵強制清除快取並更新網頁最新版本（保留登入與收藏）
  refreshAppBtn.addEventListener('click', async () => {
    refreshAppBtn.disabled = true;
    refreshAppBtn.textContent = '🔄 更新中…';
    showToast('正在檢查並更新至最新版本…');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
    } catch {
      // 忽略瀏覽器權限限制，仍執行防快取重整
    }
    const url = new URL(window.location.href);
    url.searchParams.set('refresh', Date.now().toString());
    window.location.replace(url.toString());
  });

  // ==================== 收藏管理 ====================
  function loadFavorites() {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveFavorites() {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
    updateFavBadge();
  }

  function updateFavBadge() {
    const count = favorites.size;
    favBadge.textContent = count;
    favBadge.classList.toggle('hidden', count === 0);
  }

  function toggleFavorite(id, e) {
    if (e) e.stopPropagation();
    if (favorites.has(id)) {
      favorites.delete(id);
      showToast('已從必拍清單移除');
    } else {
      favorites.add(id);
      showToast('已加入我的必拍清單 ❤️');
    }
    saveFavorites();
    renderGallery();
    renderFavorites();
    if (!poseModal.classList.contains('hidden')) {
      const p = currentFilteredList[currentModalIndex];
      if (p && p.id === id) {
        modalFavBtn.textContent = favorites.has(id) ? '❤️' : '🤍';
      }
    }
  }

  // ==================== 姿勢圖鑑渲染 ====================
  function getFilteredPoses() {
    const q = currentSearch.trim().toLowerCase();
    return POSES_DATA.filter(p => {
      if (currentCat !== 'all' && p.category !== currentCat) return false;
      if (onlyIllustrated && !p.img) return false;
      if (!q) return true;
      const hay = `${p.id} ${p.title} ${p.howTo} ${p.cue} ${p.tip} ${p.tags.join(' ')} ${CAT_LABELS[p.category]}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function createPoseCard(pose, listRef, indexInList) {
    const card = document.createElement('article');
    card.className = 'pose-card';
    const isFav = favorites.has(pose.id);
    const numStr = `#${String(pose.id).padStart(2, '0')}`;

    const visualHtml = pose.img
      ? `<img src="${pose.img}" alt="${pose.title}" loading="lazy" />`
      : `<div class="pose-placeholder">
           <div class="pose-placeholder-icon">${CAT_ICONS[pose.category]}</div>
           <p class="pose-placeholder-desc">${pose.howTo}</p>
           <span class="pose-placeholder-tag">🎨 統一手繪圖待補</span>
         </div>`;

    card.innerHTML = `
      <div class="pose-thumb">
        ${visualHtml}
        <span class="pose-num-badge">${numStr}</span>
        <button class="card-fav-btn" type="button" aria-label="收藏">${isFav ? '❤️' : '🤍'}</button>
      </div>
      <div class="pose-body">
        <span class="pose-cat-tag">${CAT_LABELS[pose.category]}</span>
        <h3 class="pose-title">${pose.title}</h3>
        <p class="pose-mini-cue">${pose.cue}</p>
      </div>
    `;

    card.querySelector('.card-fav-btn').addEventListener('click', (e) => toggleFavorite(pose.id, e));
    card.addEventListener('click', () => openModal(listRef, indexInList));
    return card;
  }

  function renderGallery() {
    currentFilteredList = getFilteredPoses();
    poseGrid.innerHTML = '';

    const catText = currentCat === 'all' ? '全部' : CAT_LABELS[currentCat];
    resultCountText.textContent = `${catText} · 共 ${currentFilteredList.length} 組姿勢`;

    if (currentFilteredList.length === 0) {
      emptySearchState.classList.remove('hidden');
      return;
    }
    emptySearchState.classList.add('hidden');

    const frag = document.createDocumentFragment();
    currentFilteredList.forEach((pose, idx) => {
      frag.appendChild(createPoseCard(pose, currentFilteredList, idx));
    });
    poseGrid.appendChild(frag);
  }

  // 分類切換
  document.querySelectorAll('.cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentCat = chip.dataset.cat;
      renderGallery();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // 搜尋
  searchInput.addEventListener('input', () => {
    currentSearch = searchInput.value;
    clearSearchBtn.classList.toggle('hidden', !currentSearch);
    renderGallery();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    currentSearch = '';
    clearSearchBtn.classList.add('hidden');
    renderGallery();
  });

  resetFilterBtn.addEventListener('click', () => {
    currentCat = 'all';
    currentSearch = '';
    onlyIllustrated = false;
    onlyIllustratedBtn.classList.remove('active');
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    document.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.cat === 'all'));
    renderGallery();
  });

  onlyIllustratedBtn.addEventListener('click', () => {
    onlyIllustrated = !onlyIllustrated;
    onlyIllustratedBtn.classList.toggle('active', onlyIllustrated);
    renderGallery();
  });

  quickRandomBtn.addEventListener('click', () => {
    const pool = currentFilteredList.length ? currentFilteredList : POSES_DATA;
    const randIdx = Math.floor(Math.random() * pool.length);
    openModal(pool, randIdx);
  });

  // ==================== 互動式現場提詞機 ====================
  function getTpList() {
    return INTERACTIVE_CUES.filter(c => c.cat === currentTpCat);
  }

  function renderTeleprompter() {
    const list = getTpList();
    if (!list.length) return;
    currentTpIndex = ((currentTpIndex % list.length) + list.length) % list.length;
    const item = list[currentTpIndex];
    tpTag.textContent = item.tag;
    tpCounter.textContent = `${currentTpIndex + 1} / ${list.length}`;
    tpTitle.textContent = item.title;
    tpScript.textContent = item.script;
    tpFollowup.textContent = item.followup;
  }

  tpCatBar.querySelectorAll('.mini-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      tpCatBar.querySelectorAll('.mini-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentTpCat = chip.dataset.tcat;
      currentTpIndex = 0;
      renderTeleprompter();
    });
  });

  tpPrevBtn.addEventListener('click', () => {
    currentTpIndex -= 1;
    renderTeleprompter();
  });

  tpNextBtn.addEventListener('click', () => {
    currentTpIndex += 1;
    renderTeleprompter();
  });

  tpRandBtn.addEventListener('click', () => {
    const list = getTpList();
    if (list.length <= 1) return;
    let next = Math.floor(Math.random() * list.length);
    if (next === currentTpIndex) next = (next + 1) % list.length;
    currentTpIndex = next;
    renderTeleprompter();
  });

  // ==================== 引領口訣分頁 ====================
  function renderCues() {
    cueList.innerHTML = '';
    CUE_SECTIONS.forEach((sec, idx) => {
      const box = document.createElement('div');
      box.className = 'cue-accordion' + (idx === 0 ? ' open' : '');
      box.innerHTML = `
        <button class="cue-acc-head" type="button">
          <div>
            <div class="cue-acc-title">${sec.icon} ${sec.title}</div>
            <div class="cue-acc-sub">${sec.subtitle}</div>
          </div>
          <span class="cue-acc-arrow">▼</span>
        </button>
        <div class="cue-acc-body">
          ${sec.items.map(it => `
            <div class="cue-item">
              <div class="cue-item-label">${it.label}</div>
              <p class="cue-item-text">${it.text}</p>
            </div>
          `).join('')}
        </div>
      `;
      box.querySelector('.cue-acc-head').addEventListener('click', () => {
        box.classList.toggle('open');
      });
      cueList.appendChild(box);
    });
  }

  oracleCatBar.querySelectorAll('.mini-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      oracleCatBar.querySelectorAll('.mini-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentOracleCat = chip.dataset.ocat;
    });
  });

  drawPoseBtn.addEventListener('click', () => {
    const pool = currentOracleCat === 'all'
      ? POSES_DATA
      : POSES_DATA.filter(p => p.category === currentOracleCat);
    const picked = pool[Math.floor(Math.random() * pool.length)];

    const thumbHtml = picked.img
      ? `<img src="${picked.img}" alt="${picked.title}" />`
      : `<div class="oracle-picked-placeholder">${CAT_ICONS[picked.category]}</div>`;

    oracleResult.innerHTML = `
      <div class="oracle-picked">
        ${thumbHtml}
        <div class="oracle-picked-info">
          <h3>#${String(picked.id).padStart(2, '0')} ${picked.title}</h3>
          <p class="oracle-picked-cue">${picked.cue}</p>
          <span class="oracle-picked-more">點此看完整教學與避雷提醒 →</span>
        </div>
      </div>
    `;
    oracleResult.querySelector('.oracle-picked').addEventListener('click', () => {
      const idx = POSES_DATA.findIndex(p => p.id === picked.id);
      openModal(POSES_DATA, idx);
    });
  });

  // ==================== 我的必拍清單 ====================
  function renderFavorites() {
    const favPoses = POSES_DATA.filter(p => favorites.has(p.id));
    favGrid.innerHTML = '';

    if (favPoses.length === 0) {
      favSubtitle.textContent = '點擊卡片右上角愛心，整理專屬清單給攝影師！';
      emptyFavState.classList.remove('hidden');
      copyFavBtn.disabled = true;
      clearFavBtn.disabled = true;
      return;
    }

    favSubtitle.textContent = `目前已收藏 ${favPoses.length} 組必拍姿勢`;
    emptyFavState.classList.add('hidden');
    copyFavBtn.disabled = false;
    clearFavBtn.disabled = false;

    const frag = document.createDocumentFragment();
    favPoses.forEach((pose, idx) => {
      frag.appendChild(createPoseCard(pose, favPoses, idx));
    });
    favGrid.appendChild(frag);
  }

  copyFavBtn.addEventListener('click', async () => {
    const favPoses = POSES_DATA.filter(p => favorites.has(p.id));
    if (!favPoses.length) return;
    const text = '【我們的婚紗／類婚紗必拍姿勢清單】\n' +
      favPoses.map(p => `- #${String(p.id).padStart(2, '0')} [${CAT_LABELS[p.category]}] ${p.title}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('已複製必拍清單，可直接貼給攝影師！');
    } catch {
      showToast('複製失敗，請手動截圖保存');
    }
  });

  clearFavBtn.addEventListener('click', () => {
    if (!favorites.size) return;
    if (confirm('確定要清空所有已收藏的必拍姿勢嗎？')) {
      favorites.clear();
      saveFavorites();
      renderGallery();
      renderFavorites();
      showToast('已清空必拍清單');
    }
  });

  goGalleryBtn.addEventListener('click', () => switchTab('gallery'));

  // ==================== 詳情 Modal ====================
  let modalSourceList = POSES_DATA;

  function openModal(list, index) {
    modalSourceList = list;
    currentModalIndex = index;
    renderModalContent();
    poseModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function renderModalContent() {
    const pose = modalSourceList[currentModalIndex];
    if (!pose) return;
    modalMeta.textContent = `#${String(pose.id).padStart(2, '0')} · ${CAT_LABELS[pose.category]}`;
    if (pose.img) {
      modalImgWrap.classList.remove('hidden');
      modalImg.src = pose.img;
      modalImg.alt = pose.title;
    } else {
      modalImgWrap.classList.add('hidden');
      modalImg.src = '';
    }
    modalTitle.textContent = pose.title;
    modalTags.innerHTML = pose.tags.map(t => `<span class="tag-pill">#${t}</span>`).join('');
    modalCue.textContent = pose.cue;
    modalHowTo.textContent = pose.howTo;
    modalTip.textContent = pose.tip;
    modalFavBtn.textContent = favorites.has(pose.id) ? '❤️' : '🤍';
  }

  function stepModal(delta) {
    if (!modalSourceList.length) return;
    currentModalIndex = (currentModalIndex + delta + modalSourceList.length) % modalSourceList.length;
    renderModalContent();
  }

  function closeModal() {
    poseModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  modalFavBtn.addEventListener('click', () => {
    const pose = modalSourceList[currentModalIndex];
    if (pose) toggleFavorite(pose.id);
  });

  closeModalBtn.addEventListener('click', closeModal);
  prevPoseBtn.addEventListener('click', () => stepModal(-1));
  nextPoseBtn.addEventListener('click', () => stepModal(1));
  poseModal.addEventListener('click', (e) => {
    if (e.target === poseModal) closeModal();
  });

  // ==================== 底部導覽列切換 ====================
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    if (tabName === 'favorites') renderFavorites();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ==================== Toast ====================
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2000);
  }

  // 初始化
  initLock();
  updateFavBadge();
  renderGallery();
  renderTeleprompter();
  renderCues();
  renderFavorites();
})();
