/**
 * 연령별 교육 앱 - 메인 로직
 */

// ─────────────────────────────────────────
// 상태 관리
// ─────────────────────────────────────────
const state = {
  currentAgeId: 'infant',
  currentTab: 'theory',        // theory | characteristics | teaching
  searchQuery: '',
  isSearchMode: false,
  favorites: new Set(),
  quiz: {
    open: false,
    questions: [],
    currentIndex: 0,
    answered: false,
    score: 0,
    finished: false,
    ageId: null
  }
};

// 즐겨찾기 로드
try {
  const saved = localStorage.getItem('edu-favorites');
  if (saved) state.favorites = new Set(JSON.parse(saved));
} catch(e) {}

// ─────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────
function getCurrentGroup() {
  return AGE_GROUPS.find(g => g.id === state.currentAgeId);
}

function saveFavorites() {
  try { localStorage.setItem('edu-favorites', JSON.stringify([...state.favorites])); } catch(e) {}
}

function esc(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function highlight(text, query) {
  if (!query) return esc(text);
  const re = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`, 'gi');
  return esc(text).replace(re, '<mark>$1</mark>');
}

function colorDark(hex) {
  // 색상을 약간 어둡게 (그라디언트용)
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 40);
  const g = Math.max(0, ((n >> 8)  & 255) - 40);
  const b = Math.max(0, ( n        & 255) - 40);
  return '#' + [r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
}

function setAgeVars(group) {
  const root = document.documentElement;
  root.style.setProperty('--age-color', group.color);
  root.style.setProperty('--age-color-dark', colorDark(group.color));
  root.style.setProperty('--age-color-light', group.colorLight);
  root.style.setProperty('--age-icon', `"${group.icon}"`);
}

// ─────────────────────────────────────────
// 사이드바 렌더링
// ─────────────────────────────────────────
function renderSidebar() {
  const list = document.getElementById('ageNavList');
  list.innerHTML = AGE_GROUPS.map(g => `
    <li class="age-nav__item ${g.id === state.currentAgeId ? 'active' : ''}"
        style="--age-color:${g.color}"
        data-age="${g.id}"
        tabindex="0"
        role="button"
        aria-label="${g.name} ${g.ageRange}">
      <div class="age-nav__icon" style="background:${g.color}">${g.icon}</div>
      <div class="age-nav__info">
        <div class="age-nav__name">${g.name}</div>
        <div class="age-nav__range">${g.ageRange}</div>
      </div>
    </li>
  `).join('');
}

// ─────────────────────────────────────────
// 메인 콘텐츠 렌더링
// ─────────────────────────────────────────
function renderContent() {
  const group = getCurrentGroup();
  setAgeVars(group);

  // 배너
  document.getElementById('ageBanner').innerHTML = `
    <div class="age-banner__icon">${group.icon}</div>
    <div>
      <div class="age-banner__title">${group.name}</div>
      <div class="age-banner__range">${group.ageRange}</div>
    </div>
  `;

  // 즐겨찾기 버튼
  const favBtn = document.getElementById('favBtn');
  const isFav = state.favorites.has(state.currentAgeId);
  favBtn.innerHTML = isFav ? '★' : '☆';
  favBtn.title = isFav ? '즐겨찾기 해제' : '즐겨찾기 추가';
  favBtn.classList.toggle('active', isFav);

  // 탭 버튼 활성화
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === state.currentTab);
  });

  // 탭 콘텐츠
  const area = document.getElementById('tabContent');
  if (state.currentTab === 'theory')          area.innerHTML = renderTheory(group);
  else if (state.currentTab === 'characteristics') area.innerHTML = renderCharacteristics(group);
  else                                         area.innerHTML = renderTeaching(group);
}

// ─── 발달 이론 탭 ───
function renderTheory(group) {
  return `<div class="theory-grid">${
    group.theories.map(t => `
      <article class="theory-card">
        <div class="theory-card__top">
          <div class="theory-card__theorist">${esc(t.theorist)}</div>
          <div class="theory-card__name">${esc(t.theory)}</div>
          <div class="theory-card__period">📅 ${esc(t.period)}</div>
        </div>
        <div class="theory-card__body">
          <p class="theory-card__content">${esc(t.content)}</p>
          <div class="key-concept-box">
            <div class="key-concept-box__title">🔑 ${esc(t.keyConceptTitle)}</div>
            <div class="key-concept-box__text">${esc(t.keyConcept)}</div>
          </div>
          <div class="theory-card__implications">
            <h4>📌 교육적 시사점</h4>
            <ul class="implications-list">
              ${t.implications.map(imp => `<li>${esc(imp)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </article>
    `).join('')
  }</div>`;
}

// ─── 발달 특성 탭 ───
const CHAR_META = {
  physical:       { icon: '🏃', bg: '#FFF0F3', label: '신체발달' },
  cognitive:      { icon: '🧠', bg: '#F0F4FF', label: '인지발달' },
  language:       { icon: '💬', bg: '#F0FFF4', label: '언어발달' },
  socialEmotional:{ icon: '❤️', bg: '#FFF8EF', label: '사회정서발달' }
};

function renderCharacteristics(group) {
  const ch = group.characteristics;
  return `<div class="characteristics-grid">${
    Object.entries(ch).map(([key, data]) => {
      const meta = CHAR_META[key] || { icon:'📋', bg:'#F8F9FA', label: data.title };
      return `
        <div class="char-card">
          <div class="char-card__header" style="--char-bg:${meta.bg}; background:${meta.bg}">
            ${meta.icon} ${esc(data.title)}
          </div>
          <div class="char-card__body">
            <ul class="char-list">
              ${data.points.map(p => `<li>${esc(p)}</li>`).join('')}
            </ul>
          </div>
        </div>
      `;
    }).join('')
  }</div>`;
}

// ─── 교수학습방법 탭 ───
function renderTeaching(group) {
  const tm = group.teachingMethods;
  return `
    <div class="teaching-section">
      <div class="principles-card">
        <h3>🎯 핵심 교수 원리</h3>
        <ul class="principles-list">
          ${tm.principles.map(p => `<li>${esc(p)}</li>`).join('')}
        </ul>
      </div>
      <div>
        <h3 style="font-size:.95rem;font-weight:700;margin-bottom:14px;">📚 교수·학습 전략</h3>
        <div class="strategies-grid">
          ${tm.strategies.map(s => `
            <div class="strategy-card">
              <div class="strategy-card__header">
                <div class="strategy-card__name">✅ ${esc(s.name)}</div>
              </div>
              <div class="strategy-card__body">
                <p class="strategy-card__desc">${esc(s.description)}</p>
                <div class="strategy-card__examples-title">활동 예시</div>
                <div class="strategy-card__examples">
                  ${s.examples.map(e => `<span class="strategy-card__example-tag">${esc(e)}</span>`).join('')}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

// ─────────────────────────────────────────
// 검색
// ─────────────────────────────────────────
function renderSearch(query) {
  const q = query.trim().toLowerCase();
  if (!q) { exitSearch(); return; }

  state.isSearchMode = true;
  document.getElementById('mainTitle').textContent = `"${query}" 검색 결과`;

  const results = [];
  AGE_GROUPS.forEach(group => {
    // 이론 검색
    group.theories.forEach(t => {
      const text = `${t.theorist} ${t.theory} ${t.content} ${t.keyConcept}`;
      if (text.toLowerCase().includes(q)) {
        results.push({
          ageId: group.id, ageName: group.name, color: group.color, colorLight: group.colorLight,
          title: `${t.theorist} - ${t.theory}`,
          snippet: t.content.slice(0, 80) + '…',
          tab: 'theory'
        });
      }
    });
    // 특성 검색
    Object.values(group.characteristics).forEach(ch => {
      ch.points.forEach(p => {
        if (p.toLowerCase().includes(q)) {
          results.push({
            ageId: group.id, ageName: group.name, color: group.color, colorLight: group.colorLight,
            title: `${ch.title} — ${group.name}`,
            snippet: p.slice(0, 80) + '…',
            tab: 'characteristics'
          });
        }
      });
    });
    // 교수학습방법 검색
    group.teachingMethods.strategies.forEach(s => {
      if ((s.name + s.description).toLowerCase().includes(q)) {
        results.push({
          ageId: group.id, ageName: group.name, color: group.color, colorLight: group.colorLight,
          title: s.name,
          snippet: s.description.slice(0, 80) + '…',
          tab: 'teaching'
        });
      }
    });
  });

  const area = document.getElementById('tabContent');
  document.getElementById('ageBanner').innerHTML = '';
  document.querySelector('.tab-nav').style.display = 'none';
  document.getElementById('favBtn').style.display = 'none';

  if (!results.length) {
    area.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon">🔍</div>
        <div class="empty-state__msg">"<strong>${esc(query)}</strong>"에 해당하는 결과가 없습니다.</div>
      </div>`;
    return;
  }

  area.innerHTML = `<div class="search-results">${
    results.map((r, i) => `
      <div class="search-result-item"
           data-age="${r.ageId}" data-tab="${r.tab}"
           style="border-left:3px solid ${r.color}"
           tabindex="0">
        <span class="search-result-item__age"
              style="background:${r.colorLight};color:${r.color}">
          ${esc(r.ageName)}
        </span>
        <div class="search-result-item__title">${highlight(r.title, query)}</div>
        <div class="search-result-item__snippet">${highlight(r.snippet, query)}</div>
      </div>
    `).join('')
  }</div>`;

  // 검색 결과 클릭 이벤트
  area.querySelectorAll('.search-result-item').forEach(el => {
    el.addEventListener('click', () => {
      state.currentAgeId = el.dataset.age;
      state.currentTab   = el.dataset.tab;
      exitSearch();
      renderSidebar();
      renderContent();
    });
  });
}

function exitSearch() {
  state.isSearchMode = false;
  state.searchQuery = '';
  document.getElementById('searchInput').value = '';
  document.querySelector('.tab-nav').style.display = '';
  document.getElementById('favBtn').style.display = '';
  document.getElementById('mainTitle').textContent = '';
}

// ─────────────────────────────────────────
// 퀴즈
// ─────────────────────────────────────────
function openQuiz(ageId) {
  const group = AGE_GROUPS.find(g => g.id === ageId) || getCurrentGroup();
  const questions = group.quizzes && group.quizzes.length
    ? group.quizzes
    : ALL_QUIZZES.filter(q => q.ageGroupId === group.id);

  if (!questions.length) { alert('이 연령대의 퀴즈가 아직 준비되지 않았습니다.'); return; }

  state.quiz = {
    open: true,
    questions: [...questions].sort(() => Math.random() - 0.5),
    currentIndex: 0,
    answered: false,
    score: 0,
    finished: false,
    ageId: group.id
  };

  setAgeVars(group);
  document.getElementById('quizOverlay').classList.add('open');
  renderQuiz();
}

function renderQuiz() {
  const q = state.quiz;
  const group = AGE_GROUPS.find(g => g.id === q.ageId);
  const modal = document.getElementById('quizModal');

  if (q.finished) {
    const pct = Math.round((q.score / q.questions.length) * 100);
    modal.querySelector('.modal__body').innerHTML = `
      <div class="quiz-result">
        <div class="quiz-result__score">${q.score}/${q.questions.length}</div>
        <div class="quiz-result__label">정답 수 (${pct}%)</div>
        <div class="quiz-result__msg">${
          pct >= 80 ? '🎉 훌륭합니다! 완벽하게 이해했어요.' :
          pct >= 60 ? '👍 잘했어요! 조금만 더 복습해보세요.' :
                     '📚 다시 한번 학습 내용을 복습해보세요.'
        }</div>
        <div class="quiz-actions" style="justify-content:center;margin-top:24px">
          <button class="btn btn-outline" id="quizRetry">다시 풀기</button>
          <button class="btn btn-primary" id="quizClose2">닫기</button>
        </div>
      </div>`;
    document.getElementById('quizRetry').onclick = () => openQuiz(q.ageId);
    document.getElementById('quizClose2').onclick = closeQuiz;
    return;
  }

  const cur = q.questions[q.currentIndex];
  const total = q.questions.length;

  modal.querySelector('.modal__body').innerHTML = `
    <div class="quiz-progress">
      <span>${q.currentIndex + 1} / ${total}</span>
      <div class="quiz-progress__bar">
        <div class="quiz-progress__fill" style="width:${((q.currentIndex+1)/total)*100}%"></div>
      </div>
    </div>
    <div class="quiz-age-badge">${group ? group.name : ''}</div>
    <div class="quiz-question">${esc(cur.question)}</div>
    <div class="quiz-options">
      ${cur.options.map((opt, i) => `
        <button class="quiz-option" data-idx="${i}">${esc(opt)}</button>
      `).join('')}
    </div>
    <div class="quiz-explanation" id="quizExp">💡 ${esc(cur.explanation)}</div>
    <div class="quiz-actions">
      <button class="btn btn-primary" id="quizNext" style="display:none">
        ${q.currentIndex + 1 < total ? '다음 문제 →' : '결과 보기'}
      </button>
    </div>
  `;

  // 선택지 이벤트
  modal.querySelectorAll('.quiz-option').forEach(btn => {
    btn.addEventListener('click', () => {
      if (q.answered) return;
      q.answered = true;
      const selected = parseInt(btn.dataset.idx);
      const correct = cur.answer;

      modal.querySelectorAll('.quiz-option').forEach((b, i) => {
        b.disabled = true;
        if (i === correct) b.classList.add('correct');
        if (i === selected && selected !== correct) b.classList.add('wrong');
      });

      if (selected === correct) q.score++;
      document.getElementById('quizExp').classList.add('show');
      document.getElementById('quizNext').style.display = '';
    });
  });

  // 다음 문제
  document.getElementById('quizNext').onclick = () => {
    q.currentIndex++;
    q.answered = false;
    if (q.currentIndex >= q.questions.length) q.finished = true;
    renderQuiz();
  };
}

function closeQuiz() {
  state.quiz.open = false;
  document.getElementById('quizOverlay').classList.remove('open');
}

// ─────────────────────────────────────────
// 이벤트 바인딩
// ─────────────────────────────────────────
function bindEvents() {
  // 사이드바 연령대 클릭
  document.getElementById('ageNavList').addEventListener('click', e => {
    const item = e.target.closest('.age-nav__item');
    if (!item) return;
    state.currentAgeId = item.dataset.age;
    state.currentTab = 'theory';
    if (state.isSearchMode) exitSearch();
    renderSidebar();
    renderContent();
    // 모바일: 사이드바 닫기
    document.getElementById('sidebar').classList.remove('open');
  });

  // 키보드 접근성
  document.getElementById('ageNavList').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.target.click();
    }
  });

  // 탭 버튼
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.currentTab = btn.dataset.tab;
      renderContent();
    });
  });

  // 검색
  const searchInput = document.getElementById('searchInput');
  let searchTimer;
  searchInput.addEventListener('input', e => {
    clearTimeout(searchTimer);
    const q = e.target.value.trim();
    searchTimer = setTimeout(() => {
      if (q) renderSearch(q);
      else { exitSearch(); renderSidebar(); renderContent(); }
    }, 300);
  });
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { exitSearch(); renderSidebar(); renderContent(); }
  });

  // 즐겨찾기
  document.getElementById('favBtn').addEventListener('click', () => {
    if (state.favorites.has(state.currentAgeId)) {
      state.favorites.delete(state.currentAgeId);
    } else {
      state.favorites.add(state.currentAgeId);
    }
    saveFavorites();
    renderContent();
  });

  // 퀴즈 버튼
  document.getElementById('quizBtn').addEventListener('click', () => {
    openQuiz(state.currentAgeId);
  });

  // 퀴즈 닫기
  document.getElementById('quizClose').addEventListener('click', closeQuiz);
  document.getElementById('quizOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('quizOverlay')) closeQuiz();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.quiz.open) closeQuiz();
  });

  // 모바일 햄버거
  document.getElementById('menuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  // 인쇄
  document.getElementById('printBtn').addEventListener('click', () => window.print());
}

// ─────────────────────────────────────────
// 초기화
// ─────────────────────────────────────────
function init() {
  try {
    renderSidebar();
    renderContent();
    bindEvents();
  } catch(e) {
    console.error('초기화 오류:', e);
    document.getElementById('tabContent').innerHTML =
      `<div class="empty-state"><div class="empty-state__icon">⚠️</div>
       <div class="empty-state__msg">오류가 발생했습니다: ${e.message}</div></div>`;
  }
}

// 스크립트가 body 맨 아래에 있으므로 DOM이 이미 준비된 경우 직접 실행
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
