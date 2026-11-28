/**
 * CBT Latihan Soal UT - Foku Companion App Engine v4.0
 * Features:
 * 1. Upload File PDF Langsung dari HP / Laptop (Bebas Watermark & Iklan)
 * 2. 3 Mode Belajar Lengkap:
 *    - Mode 1: Latihan Soal 45 (Diacak Terus dengan Timer CBT)
 *    - Mode 2: Mode Kisi-kisi Sesuai PDF (Urut 1..N + Kunci & Pembahasan)
 *    - Mode 3: Mode Latihan Langsung (Instant Feedback: Klik Opsi -> Langsung Keluar Jawaban & Pembahasan)
 * 3. Quick Presets dari 4 Bank Soal Real (Akuntansi Manajemen, AKM II, Hukum Bisnis, Manajemen Keuangan)
 * 4. Foku Mobile UI, Dark Mode, Keamanan Login Pribadi (utkanwil / lulus100%)
 */

document.addEventListener('DOMContentLoaded', () => {
    const AUTH_USER = 'utkanwil';
    const AUTH_PASS = 'lulus100%';

        // State Aplikasi
    const appState = {
        isLoggedIn: false,
        isDarkMode: false,
        activeTab: 'dashboard',
        
        // Sumber Soal Aktif
        currentSourceTitle: 'Belum ada file dipilih',
        questionBank: [], // Seluruh butir soal yang berhasil diekstrak
        
        // Mode Belajar: 'exam_45' | 'kisi_kisi' | 'instant'
        currentMode: 'exam_45',
        selectedTimerMinutes: 90,
        
        // Sesi Latihan / Ujian
        currentSession: null,
        userAnswers: {},
        doubtfulQuestions: {},
        currentQuestionIndex: 0,
        
        // Timer
        timerInterval: null,
        remainingSeconds: 0,
        examStartTime: null,
        examEndTime: null,
        
        // Instant Mode Tracker
        instantStats: {
            correct: 0,
            wrong: 0
        }
    };

    const parser = new UTPDFParser();

    // DOM Elements
    const elements = {
        body: document.body,
        screenLogin: document.getElementById('screen-login'),
        appShell: document.getElementById('app-shell'),
        loginForm: document.getElementById('login-form'),
        loginUsername: document.getElementById('login-username'),
        loginPassword: document.getElementById('login-password'),
        loginRemember: document.getElementById('login-remember'),
        loginErrorAlert: document.getElementById('login-error-alert'),
        btnTogglePassword: document.getElementById('btn-toggle-password'),
        btnLogout: document.getElementById('btn-logout'),

        // Top Header
        greetingTime: document.getElementById('greeting-time'),
        greetingDate: document.getElementById('greeting-date'),
        btnToggleDarkMode: document.getElementById('btn-toggle-dark-mode'),
        darkModeIcon: document.getElementById('dark-mode-icon'),
        metaThemeColor: document.getElementById('meta-theme-color'),
        headerStatBadge: document.getElementById('header-stat-badge'),

        // Views
        sectionDashboard: document.getElementById('section-dashboard'),
        sectionBank: document.getElementById('section-bank'),
        sectionExam: document.getElementById('section-exam'),
        sectionResult: document.getElementById('section-result'),

        // Dashboard Elements
        mascotSpeechText: document.getElementById('mascot-speech-text'),
        heroTotalBankVal: document.getElementById('hero-total-bank-val'),
        dropZone: document.getElementById('drop-zone'),
        fileInput: document.getElementById('file-input'),
        btnSelectFile: document.getElementById('btn-select-file'),

        // Active PDF Section & Modes
        activePdfSection: document.getElementById('active-pdf-section'),
        loadedPdfTitle: document.getElementById('loaded-pdf-title'),
        loadedPdfBadge: document.getElementById('loaded-pdf-badge'),
        btnChangePdf: document.getElementById('btn-change-pdf'),
        btnStartModeExam: document.getElementById('btn-start-mode-exam'),
        btnStartModeKisi: document.getElementById('btn-start-mode-kisi'),
        btnStartModeInstant: document.getElementById('btn-start-mode-instant'),

        // Time Adjuster
        displayTimerVal: document.getElementById('display-timer-val'),
        btnTimeMinus: document.getElementById('btn-time-minus'),
        btnTimePlus: document.getElementById('btn-time-plus'),
        timePresetPills: document.querySelectorAll('.time-preset-pill'),

        // Loading Overlay
        matkulLoadingOverlay: document.getElementById('matkul-loading-overlay'),
        loadingMatkulTitle: document.getElementById('loading-matkul-title'),
        loadingMatkulDesc: document.getElementById('loading-matkul-desc'),
        loadingProgressBar: document.getElementById('loading-progress-bar'),

        // Bottom Navigation Bar
        appBottomNav: document.getElementById('app-bottom-nav'),
        tabNavHome: document.getElementById('tab-nav-home'),
        tabNavFocus: document.getElementById('tab-nav-focus'),
        tabNavBank: document.getElementById('tab-nav-bank'),
        tabNavGoals: document.getElementById('tab-nav-goals'),

        // Exam Screen
        btnExamBack: document.getElementById('btn-exam-back'),
        btnExamDrawerExit: document.getElementById('mobile-btn-drawer-exit'),
        examModeLabel: document.getElementById('exam-mode-label'),
        examTimerContainer: document.getElementById('exam-timer-container'),
        examTimerIcon: document.getElementById('exam-timer-icon'),
        examTimerDisplay: document.getElementById('exam-timer-display'),
        instantScoreBar: document.getElementById('instant-score-bar'),
        instantCorrectNum: document.getElementById('instant-correct-num'),
        instantWrongNum: document.getElementById('instant-wrong-num'),
        instantRemainNum: document.getElementById('instant-remain-num'),
        qCurrentNum: document.getElementById('q-current-num'),
        qTotalNum: document.getElementById('q-total-num'),
        qText: document.getElementById('q-text'),
        qOptionsContainer: document.getElementById('q-options-container'),
        qExplanationBox: document.getElementById('q-explanation-box'),
        expStatusPill: document.getElementById('exp-status-pill'),
        qExplanationText: document.getElementById('q-explanation-text'),

        // Floating Exam Bottom Bar
        mobileExamBottomBar: document.getElementById('mobile-exam-bottom-bar'),
        mobileBtnPrev: document.getElementById('mobile-btn-prev'),
        mobileBtnNext: document.getElementById('mobile-btn-next'),
        mobileBtnDoubtful: document.getElementById('mobile-btn-doubtful'),
        mobileBtnGrid: document.getElementById('mobile-btn-grid'),
        mobQNum: document.getElementById('mob-q-num'),

        // Slide-up Drawer
        mobileDrawerOverlay: document.getElementById('mobile-drawer-overlay'),
        btnCloseDrawer: document.getElementById('btn-close-drawer'),
        mobileDrawerNavGrid: document.getElementById('mobile-drawer-nav-grid'),
        mobileBtnFinishExam: document.getElementById('mobile-btn-finish-exam'),

        // Bank Screen (Kisi-kisi)
        btnBankBack: document.getElementById('btn-bank-back'),
        btnBankStartNow: document.getElementById('btn-bank-start-now'),
        bankCurrentMatkulTitle: document.getElementById('bank-current-matkul-title'),
        bankCountBadge: document.getElementById('bank-count-badge'),
        bankValidCount: document.getElementById('bank-valid-count'),
        bankSearchInput: document.getElementById('bank-search-input'),
        questionListContainer: document.getElementById('question-list-container'),

        // Result Screen
        resultScore: document.getElementById('result-score'),
        resultGradeBadge: document.getElementById('result-grade-badge'),
        resultStatusText: document.getElementById('result-status-text'),
        resultCorrectCount: document.getElementById('result-correct-count'),
        resultWrongCount: document.getElementById('result-wrong-count'),
        resultEmptyCount: document.getElementById('result-empty-count'),
        resultDuration: document.getElementById('result-duration'),
        resultReviewContainer: document.getElementById('result-review-container'),
        btnFilterAll: document.getElementById('btn-filter-all'),
        btnFilterWrong: document.getElementById('btn-filter-wrong'),
        btnFilterCorrect: document.getElementById('btn-filter-correct'),
        btnRetakeAll: document.getElementById('btn-retake-all'),
        btnRetakeWrong: document.getElementById('btn-retake-wrong'),
        btnBackToDashboard: document.getElementById('btn-back-to-dashboard')
    };

    // ==============================================================
    // 1. INISIALISASI TEMA & AUTH
    // ==============================================================
    initTheme();
    updateIndonesianGreeting();
    checkExistingAuth();

    function initTheme() {
        const savedDark = localStorage.getItem('cbt_dark_mode');
        if (savedDark === 'true') {
            appState.isDarkMode = true;
            elements.body.classList.add('dark-mode');
            elements.body.classList.remove('light-mode');
            elements.darkModeIcon.textContent = '☀️';
            if (elements.metaThemeColor) elements.metaThemeColor.setAttribute('content', '#0b1120');
        } else {
            appState.isDarkMode = false;
            elements.body.classList.remove('dark-mode');
            elements.body.classList.add('light-mode');
            elements.darkModeIcon.textContent = '🌙';
            if (elements.metaThemeColor) elements.metaThemeColor.setAttribute('content', '#f4f8fe');
        }
    }

    elements.btnToggleDarkMode.addEventListener('click', () => {
        appState.isDarkMode = !appState.isDarkMode;
        if (appState.isDarkMode) {
            elements.body.classList.add('dark-mode');
            elements.body.classList.remove('light-mode');
            elements.darkModeIcon.textContent = '☀️';
            localStorage.setItem('cbt_dark_mode', 'true');
            if (elements.metaThemeColor) elements.metaThemeColor.setAttribute('content', '#0b1120');
        } else {
            elements.body.classList.remove('dark-mode');
            elements.body.classList.add('light-mode');
            elements.darkModeIcon.textContent = '🌙';
            localStorage.setItem('cbt_dark_mode', 'false');
            if (elements.metaThemeColor) elements.metaThemeColor.setAttribute('content', '#f4f8fe');
        }
    });

    function updateIndonesianGreeting() {
        const now = new Date();
        const hour = now.getHours();
        let greeting = 'Selamat Pagi';
        if (hour >= 11 && hour < 15) greeting = 'Selamat Siang';
        else if (hour >= 15 && hour < 18) greeting = 'Selamat Sore';
        else if (hour >= 18 || hour < 4) greeting = 'Selamat Malam';

        elements.greetingTime.textContent = greeting;
        const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        elements.greetingDate.textContent = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    }

    function checkExistingAuth() {
        const savedAuth = localStorage.getItem('cbt_ut_auth') || sessionStorage.getItem('cbt_ut_auth');
        if (savedAuth === 'true') {
            appState.isLoggedIn = true;
            elements.screenLogin.classList.add('hidden');
            elements.appShell.classList.remove('hidden');
            resetToEmptyUploadState();
        } else {
            elements.screenLogin.classList.remove('hidden');
            elements.appShell.classList.add('hidden');
        }
    }

    elements.loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = elements.loginUsername.value.trim();
        const pass = elements.loginPassword.value.trim();

        if (user === AUTH_USER && pass === AUTH_PASS) {
            elements.loginErrorAlert.classList.add('hidden');
            if (elements.loginRemember.checked) {
                localStorage.setItem('cbt_ut_auth', 'true');
            } else {
                sessionStorage.setItem('cbt_ut_auth', 'true');
            }
            appState.isLoggedIn = true;
            elements.screenLogin.classList.add('hidden');
            elements.appShell.classList.remove('hidden');
            resetToEmptyUploadState();
        } else {
            elements.loginErrorAlert.classList.remove('hidden');
            elements.loginPassword.value = '';
            elements.loginPassword.focus();
        }
    });

    elements.btnTogglePassword.addEventListener('click', () => {
        const currentType = elements.loginPassword.getAttribute('type');
        const newType = currentType === 'password' ? 'text' : 'password';
        elements.loginPassword.setAttribute('type', newType);
        elements.btnTogglePassword.textContent = newType === 'password' ? '👁️' : '🙈';
    });

    elements.btnLogout.addEventListener('click', () => {
        if (confirm('Keluar dari sesi belajar?')) {
            localStorage.removeItem('cbt_ut_auth');
            sessionStorage.removeItem('cbt_ut_auth');
            appState.isLoggedIn = false;
            clearInterval(appState.timerInterval);
            elements.screenLogin.classList.remove('hidden');
            elements.appShell.classList.add('hidden');
        }
    });

    // Reset awal: Tunggu pengguna mengupload file PDF
    function resetToEmptyUploadState() {
        appState.questionBank = [];
        appState.currentSourceTitle = 'Belum ada file dipilih';
        if (elements.heroTotalBankVal) elements.heroTotalBankVal.textContent = '0 Butir (Upload PDF)';
        if (elements.headerStatBadge) elements.headerStatBadge.textContent = '0';
        if (elements.mascotSpeechText) elements.mascotSpeechText.textContent = 'Halo! Silakan upload file PDF kisi-kisi atau soal ujian Anda untuk mulai belajar mandiri.';
        if (elements.activePdfSection) elements.activePdfSection.classList.add('hidden');
    }

    // ==============================================================
    // 2. PENANGANAN UPLOAD FILE PDF (DRAG & DROP / FILE INPUT)
    // ==============================================================
    elements.btnSelectFile.addEventListener('click', () => elements.fileInput.click());

    elements.dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropZone.classList.add('dragover');
    });

    elements.dropZone.addEventListener('dragleave', () => {
        elements.dropZone.classList.remove('dragover');
    });

    elements.dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.dropZone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleUploadedPdf(e.dataTransfer.files[0]);
        }
    });

    elements.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleUploadedPdf(e.target.files[0]);
        }
    });

    async function handleUploadedPdf(file) {
        if (!file) return;

        elements.loadingMatkulTitle.textContent = `Mengekstrak ${file.name}`;
        elements.loadingMatkulDesc.textContent = 'Membaca halaman & memproses teks PDF...';
        elements.loadingProgressBar.style.width = '20%';
        elements.matkulLoadingOverlay.classList.remove('hidden');

        try {
            const rawText = await parser.extractTextFromPDF(file, (cur, tot) => {
                const pct = Math.round(20 + (cur / tot) * 60);
                elements.loadingProgressBar.style.width = `${pct}%`;
                elements.loadingMatkulDesc.textContent = `Membaca halaman ${cur}/${tot}...`;
            });

            elements.loadingProgressBar.style.width = '85%';
            elements.loadingMatkulDesc.textContent = 'Menghapus watermark iklan & mendeteksi kunci...';

            const questions = parser.parseQuestions(rawText);
            elements.loadingProgressBar.style.width = '100%';
            elements.matkulLoadingOverlay.classList.add('hidden');

            if (!questions || questions.length === 0) {
                alert('Tidak ada butir soal yang berhasil diekstrak dari PDF ini. Pastikan file berisi teks soal pilihan ganda.');
                return;
            }

            // Bersihkan nama file
            const cleanTitle = file.name.replace(/\.pdf$/i, '').replace(/_/g, ' ');
            setLoadedQuestionBank(cleanTitle, questions);

            // Scroll mulus ke pilihan mode
            elements.activePdfSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

        } catch (err) {
            elements.matkulLoadingOverlay.classList.add('hidden');
            console.error('PDF extract error:', err);
            alert(`Gagal membaca file PDF: ${err.message}`);
        }
    }



    function setLoadedQuestionBank(title, questions) {
        appState.currentSourceTitle = title;
        appState.questionBank = questions;

        const total = questions.length;
        const withKey = questions.filter(q => q.correctAnswer).length;

        elements.heroTotalBankVal.textContent = `${total} Butir`;
        elements.headerStatBadge.textContent = total;

        elements.loadedPdfTitle.textContent = title;
        elements.loadedPdfBadge.textContent = `✓ ${total} Soal & Pembahasan Siap (${withKey} Kunci Valid)`;

        elements.mascotSpeechText.textContent = `File "${title}" aktif! Tersedia ${total} soal. Pilih salah satu mode belajar di bawah!`;

        elements.activePdfSection.classList.remove('hidden');
    }

    elements.btnChangePdf.addEventListener('click', () => {
        elements.fileInput.click();
    });

    // Time Adjuster Controls
    elements.btnTimeMinus.addEventListener('click', () => {
        if (appState.selectedTimerMinutes > 15) {
            appState.selectedTimerMinutes -= 15;
            updateTimerDisplay();
        }
    });

    elements.btnTimePlus.addEventListener('click', () => {
        if (appState.selectedTimerMinutes < 180) {
            appState.selectedTimerMinutes += 15;
            updateTimerDisplay();
        }
    });

    elements.timePresetPills.forEach(pill => {
        pill.addEventListener('click', () => {
            elements.timePresetPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            appState.selectedTimerMinutes = parseInt(pill.getAttribute('data-time'), 10);
            updateTimerDisplay();
        });
    });

    function updateTimerDisplay() {
        if (appState.selectedTimerMinutes === 0) {
            elements.displayTimerVal.textContent = '∞';
        } else {
            elements.displayTimerVal.textContent = appState.selectedTimerMinutes;
        }
    }

    // ==============================================================
    // 4. PENANGANAN 3 MODE BELAJAR UTAMA
    // ==============================================================

    // Mode 1: Latihan 45 Soal (Diacak Terus)
    elements.btnStartModeExam.addEventListener('click', () => {
        startModeExam45();
    });

    // Mode 2: Mode Kisi-kisi Sesuai PDF
    elements.btnStartModeKisi.addEventListener('click', () => {
        startModeKisiKisi();
    });

    // Mode 3: Mode Latihan Langsung (Instant Feedback)
    elements.btnStartModeInstant.addEventListener('click', () => {
        startModeInstantPractice();
    });

    // ==============================================================
    // IMPLEMENTASI MODE 1: LATIHAN SOAL 45 (DIACAK TERUS)
    // ==============================================================
    function startModeExam45(overrideQuestions = null) {
        if (!appState.questionBank || appState.questionBank.length === 0) {
            alert('Silakan upload file PDF kisi-kisi atau pilih bank soal terlebih dahulu!');
            return;
        }

        appState.currentMode = 'exam_45';

        let pool = overrideQuestions ? overrideQuestions : JSON.parse(JSON.stringify(appState.questionBank));
        
        // Prioritaskan butir soal yang memiliki pilihan jawaban valid
        const validPool = pool.filter(q => q.options && Object.keys(q.options).length >= 2);
        if (validPool.length >= 10) {
            pool = validPool;
        }

        // Acak urutan butir soal
        if (!overrideQuestions) {
            pool = shuffleArray(pool);
        }

        // Ambil 45 butir soal (atau sejumlah yang tersedia jika < 45)
        const count = Math.min(45, pool.length);
        const selected = pool.slice(0, count);

        // Acak opsi jawaban A, B, C, D
        selected.forEach(q => {
            const keys = Object.keys(q.options);
            const correctText = q.correctAnswer ? q.options[q.correctAnswer] : null;
            const shuffledVals = shuffleArray(keys.map(k => q.options[k]));

            const newOptions = {};
            const letters = ['A', 'B', 'C', 'D', 'E'];
            let newKey = null;

            shuffledVals.forEach((val, idx) => {
                const l = letters[idx];
                newOptions[l] = val;
                if (correctText && val === correctText) newKey = l;
            });

            q.options = newOptions;
            q.keys = Object.keys(newOptions).sort();
            q.correctAnswer = newKey;
        });

        appState.currentSession = {
            questions: selected,
            total: selected.length,
            durationMinutes: appState.selectedTimerMinutes
        };

        appState.userAnswers = {};
        appState.doubtfulQuestions = {};
        appState.currentQuestionIndex = 0;
        appState.examStartTime = Date.now();
        appState.remainingSeconds = appState.selectedTimerMinutes > 0 ? appState.selectedTimerMinutes * 60 : null;

        // Tampilan UI Ujian
        elements.examModeLabel.textContent = '🎯 Mode Ujian (45 Soal)';
        elements.examTimerContainer.classList.remove('hidden');
        elements.instantScoreBar.classList.add('hidden');
        elements.mobileBtnDoubtful.classList.remove('hidden');

        switchView('exam');
        renderExamQuestion();
        startExamTimer();
    }

    // ==============================================================
    // IMPLEMENTASI MODE 3: LATIHAN LANGSUNG (INSTANT FEEDBACK)
    // ==============================================================
    function startModeInstantPractice() {
        if (!appState.questionBank || appState.questionBank.length === 0) {
            alert('Silakan upload file PDF kisi-kisi atau pilih bank soal terlebih dahulu!');
            return;
        }

        appState.currentMode = 'instant';

        // Pada mode latihan langsung, gunakan seluruh soal urut atau terstruktur
        const pool = JSON.parse(JSON.stringify(appState.questionBank));
        
        appState.currentSession = {
            questions: pool,
            total: pool.length,
            durationMinutes: 0
        };

        appState.userAnswers = {};
        appState.doubtfulQuestions = {};
        appState.currentQuestionIndex = 0;
        appState.instantStats = { correct: 0, wrong: 0 };

        // UI Latihan Langsung
        elements.examModeLabel.textContent = '💡 Latihan Langsung';
        elements.examTimerIcon.textContent = '⚡';
        elements.examTimerDisplay.textContent = 'Santai';
        elements.instantScoreBar.classList.remove('hidden');
        elements.mobileBtnDoubtful.classList.add('hidden');

        updateInstantScoreDisplay();
        switchView('exam');
        renderExamQuestion();
    }

    function updateInstantScoreDisplay() {
        const correct = appState.instantStats.correct;
        const wrong = appState.instantStats.wrong;
        const total = appState.currentSession ? appState.currentSession.total : 0;
        const answered = Object.keys(appState.userAnswers).length;
        const remain = Math.max(0, total - answered);

        elements.instantCorrectNum.textContent = correct;
        elements.instantWrongNum.textContent = wrong;
        elements.instantRemainNum.textContent = remain;
    }

    // ==============================================================
    // RENDER SOAL (BEKERJA UNTUK MODE UJIAN & LATIHAN LANGSUNG)
    // ==============================================================
    function renderExamQuestion() {
        const session = appState.currentSession;
        if (!session) return;

        const idx = appState.currentQuestionIndex;
        const q = session.questions[idx];

        elements.qCurrentNum.textContent = idx + 1;
        elements.qTotalNum.textContent = session.total;
        elements.mobQNum.textContent = `${idx + 1}/${session.total}`;
        elements.qText.innerHTML = escapeHtml(q.question);

        const isInstantMode = (appState.currentMode === 'instant');
        const userAnswer = appState.userAnswers[q.id];
        const isAnswered = !!userAnswer;

        // Ragu-ragu
        const isDoubt = !!appState.doubtfulQuestions[q.id];
        if (isDoubt) {
            elements.mobileBtnDoubtful.classList.add('active');
            elements.mobileBtnDoubtful.innerHTML = '🚩 Ragu (Aktif)';
        } else {
            elements.mobileBtnDoubtful.classList.remove('active');
            elements.mobileBtnDoubtful.innerHTML = '🏳️ Ragu';
        }

        // Render Opsi A, B, C, D
        elements.qOptionsContainer.innerHTML = '';
        const keys = q.keys || Object.keys(q.options).sort();

        keys.forEach(k => {
            const isSelected = (userAnswer === k);
            const isTrueKey = (q.correctAnswer && q.correctAnswer.toUpperCase() === k.toUpperCase());

            const card = document.createElement('div');
            let cardClass = 'foku-opt-card';

            if (isInstantMode) {
                // Di Mode Latihan Langsung: Jika sudah dijawab, tampilkan warna seketika!
                if (isAnswered) {
                    if (isSelected && isTrueKey) {
                        cardClass += ' opt-correct';
                    } else if (isSelected && !isTrueKey) {
                        cardClass += ' opt-wrong';
                    } else if (!isSelected && isTrueKey) {
                        cardClass += ' opt-revealed-key';
                    }
                }
            } else {
                // Di Mode Ujian: Hanya tandai opsi yang dipilih pengguna
                if (isSelected) cardClass += ' selected';
            }

            card.className = cardClass;

            let extraBadge = '';
            if (isInstantMode && isAnswered) {
                if (isSelected && isTrueKey) extraBadge = '<span style="margin-left:auto; font-size:0.78rem; font-weight:800; color:#059669;">✓ Benar</span>';
                else if (isSelected && !isTrueKey) extraBadge = '<span style="margin-left:auto; font-size:0.78rem; font-weight:800; color:#dc2626;">✗ Pilihan Anda</span>';
                else if (isTrueKey) extraBadge = '<span style="margin-left:auto; font-size:0.78rem; font-weight:800; color:#059669;">✓ Kunci Jawaban</span>';
            }

            card.innerHTML = `
                <div class="foku-opt-badge">${k}</div>
                <div class="foku-opt-text" style="flex:1;">${escapeHtml(q.options[k] || '')}</div>
                ${extraBadge}
            `;

            card.addEventListener('click', () => {
                handleOptionClick(q, k);
            });

            elements.qOptionsContainer.appendChild(card);
        });

        // Kontrol Box Pembahasan
        if (isInstantMode && isAnswered) {
            elements.qExplanationBox.classList.remove('hidden');
            const isUserCorrect = (userAnswer && q.correctAnswer && userAnswer.toUpperCase() === q.correctAnswer.toUpperCase());

            if (isUserCorrect) {
                elements.expStatusPill.textContent = '✓ Jawaban Anda Benar!';
                elements.expStatusPill.className = 'badge-tag tag-correct';
            } else {
                elements.expStatusPill.textContent = `✗ Kunci yang Benar: ${q.correctAnswer || '-'}`;
                elements.expStatusPill.className = 'badge-tag tag-wrong';
            }

            elements.qExplanationText.innerHTML = escapeHtml(q.pembahasan || 'Tidak ada pembahasan khusus untuk soal ini.');
        } else {
            elements.qExplanationBox.classList.add('hidden');
        }

        // Prev & Next Buttons
        elements.mobileBtnPrev.disabled = (idx === 0);
        if (idx === session.total - 1) {
            elements.mobileBtnNext.textContent = isInstantMode ? 'Selesai Latihan 🏁' : 'Selesai 🏁';
        } else {
            elements.mobileBtnNext.textContent = 'Next ›';
        }

        renderDrawerGrid();
    }

    function handleOptionClick(q, chosenKey) {
        const isInstantMode = (appState.currentMode === 'instant');
        const prevAnswer = appState.userAnswers[q.id];

        appState.userAnswers[q.id] = chosenKey;

        if (isInstantMode) {
            // Update skor instan jika belum pernah dijawab sebelumnya
            if (!prevAnswer) {
                const isCorrect = (q.correctAnswer && chosenKey.toUpperCase() === q.correctAnswer.toUpperCase());
                if (isCorrect) appState.instantStats.correct++;
                else appState.instantStats.wrong++;
                updateInstantScoreDisplay();
            }
        }

        renderExamQuestion();
    }

    // Navigasi Ujian
    elements.mobileBtnPrev.addEventListener('click', () => {
        if (appState.currentQuestionIndex > 0) {
            appState.currentQuestionIndex--;
            renderExamQuestion();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    elements.mobileBtnNext.addEventListener('click', () => {
        const session = appState.currentSession;
        if (!session) return;

        if (appState.currentQuestionIndex < session.total - 1) {
            appState.currentQuestionIndex++;
            renderExamQuestion();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            confirmFinishSession();
        }
    });

    elements.mobileBtnDoubtful.addEventListener('click', () => {
        const q = appState.currentSession.questions[appState.currentQuestionIndex];
        if (!q) return;
        appState.doubtfulQuestions[q.id] = !appState.doubtfulQuestions[q.id];
        renderExamQuestion();
    });

    elements.mobileBtnGrid.addEventListener('click', () => {
        elements.mobileDrawerOverlay.classList.remove('hidden');
    });

    elements.btnCloseDrawer.addEventListener('click', () => {
        elements.mobileDrawerOverlay.classList.add('hidden');
    });

    elements.mobileDrawerOverlay.addEventListener('click', (e) => {
        if (e.target === elements.mobileDrawerOverlay) {
            elements.mobileDrawerOverlay.classList.add('hidden');
        }
    });

    
    // Handler Tombol Kembali ke Menu dari Sesi Soal
    function handleBackToMenu() {
        const session = appState.currentSession;
        if (!session) {
            switchView('dashboard');
            return;
        }

        if (appState.currentMode === 'exam_45') {
            const answeredCount = Object.keys(appState.userAnswers).length;
            const msg = answeredCount > 0 
                ? `Kembali ke menu utama?\n\nAnda sudah menjawab ${answeredCount} dari ${session.total} soal. Sesi ujian saat ini akan dihentikan.`
                : 'Kembali ke menu utama? Sesi latihan ini akan dihentikan.';

            if (confirm(msg)) {
                clearInterval(appState.timerInterval);
                elements.mobileDrawerOverlay.classList.add('hidden');
                switchView('dashboard');
            }
        } else {
            // Mode latihan langsung: user bisa langsung kembali tanpa peringatan berat
            elements.mobileDrawerOverlay.classList.add('hidden');
            switchView('dashboard');
        }
    }

    if (elements.btnExamBack) {
        elements.btnExamBack.addEventListener('click', handleBackToMenu);
    }
    if (elements.btnExamDrawerExit) {
        elements.btnExamDrawerExit.addEventListener('click', handleBackToMenu);
    }

    elements.mobileBtnFinishExam.addEventListener('click', () => {
        elements.mobileDrawerOverlay.classList.add('hidden');
        confirmFinishSession();
    });

    function confirmFinishSession() {
        const session = appState.currentSession;
        if (!session) return;

        const ansCount = Object.keys(appState.userAnswers).length;
        const unans = session.total - ansCount;

        const isInstant = (appState.currentMode === 'instant');
        let msg = isInstant
            ? `Selesaikan sesi latihan mandiri sekarang?\n\n• Sudah dikerjakan: ${ansCount} butir\n• Benar: ${appState.instantStats.correct}\n• Salah: ${appState.instantStats.wrong}`
            : `Selesaikan ujian sekarang?\n\n• Sudah dijawab: ${ansCount} butir\n• Belum dijawab: ${unans} butir`;

        if (!isInstant && unans > 0) {
            msg += `\n\n⚠️ Ada ${unans} soal yang masih kosong!`;
        }

        if (confirm(msg)) {
            clearInterval(appState.timerInterval);
            appState.examEndTime = Date.now();
            switchView('result');
            renderResultView();
        }
    }

    function renderDrawerGrid() {
        const session = appState.currentSession;
        if (!session) return;

        elements.mobileDrawerNavGrid.innerHTML = '';

        session.questions.forEach((q, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const isCurrent = (idx === appState.currentQuestionIndex);
            const isAnswered = !!appState.userAnswers[q.id];
            const isDoubtful = !!appState.doubtfulQuestions[q.id];

            let stateClass = 'nav-unanswered';
            if (isAnswered) stateClass = 'nav-answered';
            if (isDoubtful) stateClass = 'nav-doubtful';
            if (isCurrent) stateClass += ' nav-active';

            btn.className = `nav-grid-btn ${stateClass}`;
            btn.textContent = idx + 1;

            btn.addEventListener('click', () => {
                appState.currentQuestionIndex = idx;
                renderExamQuestion();
                elements.mobileDrawerOverlay.classList.add('hidden');
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });

            elements.mobileDrawerNavGrid.appendChild(btn);
        });
    }

    function startExamTimer() {
        clearInterval(appState.timerInterval);
        if (appState.remainingSeconds === null || appState.currentMode === 'instant') {
            elements.examTimerDisplay.textContent = 'Santai';
            return;
        }

        updateExamTimerDisplay();
        appState.timerInterval = setInterval(() => {
            appState.remainingSeconds--;
            updateExamTimerDisplay();

            if (appState.remainingSeconds <= 0) {
                clearInterval(appState.timerInterval);
                alert('Waktu ujian telah berakhir! Lembar jawaban akan dikumpulkan.');
                appState.examEndTime = Date.now();
                switchView('result');
                renderResultView();
            }
        }, 1000);
    }

    function updateExamTimerDisplay() {
        if (appState.remainingSeconds === null) return;
        const s = Math.max(0, appState.remainingSeconds);
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        elements.examTimerDisplay.textContent = `${padZero(mins)}:${padZero(secs)}`;

        if (s <= 300) {
            elements.examTimerContainer.classList.add('timer-warning');
        } else {
            elements.examTimerContainer.classList.remove('timer-warning');
        }
    }

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (appState.activeTab !== 'exam') return;
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

        const k = e.key.toUpperCase();
        if (['A', 'B', 'C', 'D', 'E'].includes(k)) {
            const q = appState.currentSession.questions[appState.currentQuestionIndex];
            if (q && q.options && q.options[k]) {
                handleOptionClick(q, k);
            }
        } else if (e.key === 'ArrowRight') {
            elements.mobileBtnNext.click();
        } else if (e.key === 'ArrowLeft') {
            elements.mobileBtnPrev.click();
        }
    });

    // ==============================================================
    // IMPLEMENTASI MODE 2: MODE KISI-KISI SESUAI PDF (URUT 1..N)
    // ==============================================================
    function startModeKisiKisi() {
        if (!appState.questionBank || appState.questionBank.length === 0) {
            alert('Silakan upload file PDF kisi-kisi atau pilih bank soal terlebih dahulu!');
            return;
        }

        appState.currentMode = 'kisi_kisi';
        renderBankView();
        switchView('bank');
    }

    function renderBankView(searchQuery = '') {
        const questions = appState.questionBank;
        const total = questions.length;
        const valid = questions.filter(q => q.correctAnswer).length;

        elements.bankCurrentMatkulTitle.textContent = appState.currentSourceTitle || 'Kisi-kisi Soal';
        elements.bankCountBadge.textContent = `${total} Butir`;
        elements.bankValidCount.textContent = valid;

        elements.questionListContainer.innerHTML = '';

        const query = (searchQuery || '').toLowerCase().trim();

        let filtered = questions;
        if (query) {
            filtered = questions.filter((q, idx) => {
                const matchNum = String(idx + 1).includes(query) || String(q.number).includes(query);
                const matchQ = (q.question || '').toLowerCase().includes(query);
                const matchP = (q.pembahasan || '').toLowerCase().includes(query);
                return matchNum || matchQ || matchP;
            });
        }

        if (filtered.length === 0) {
            elements.questionListContainer.innerHTML = `
                <div class="foku-card" style="text-align:center; padding:2rem 1rem; color:var(--text-muted);">
                    🔍 Tidak ada soal yang cocok dengan pencarian "<strong>${escapeHtml(query)}</strong>"
                </div>
            `;
            return;
        }

        filtered.forEach((q, idx) => {
            const card = document.createElement('div');
            card.className = 'foku-card';
            card.style.marginBottom = '12px';

            const keys = q.keys || Object.keys(q.options).sort();
            let optHtml = '';

            keys.forEach(k => {
                const isKey = (q.correctAnswer && q.correctAnswer.toUpperCase() === k.toUpperCase());
                let optStyle = 'font-size:0.86rem; padding:6px 10px; border-radius:8px; margin-bottom:4px; display:flex; align-items:center; gap:8px;';
                if (isKey) {
                    optStyle += ' background:var(--success-light); font-weight:700; color:#065f46; border:1px solid #10b981;';
                } else {
                    optStyle += ' background:var(--bg-card-subtle); color:var(--text-main);';
                }

                optHtml += `
                    <div style="${optStyle}">
                        <strong style="min-width:20px;">${k}.</strong>
                        <span>${escapeHtml(q.options[k] || '')}</span>
                        ${isKey ? '<span style="margin-left:auto; font-size:0.75rem; color:#059669;">✓ Kunci</span>' : ''}
                    </div>
                `;
            });

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <strong style="color:var(--primary); font-size:0.95rem;">Soal No. ${q.number || (idx + 1)}</strong>
                    <span class="badge-tag tag-correct">Kunci: ${q.correctAnswer || '-'}</span>
                </div>
                <div style="font-size:0.98rem; font-weight:600; margin-bottom:10px; line-height:1.5;">${escapeHtml(q.question)}</div>
                <div style="margin-bottom:10px;">${optHtml}</div>
                ${q.pembahasan ? `
                    <div class="foku-explanation-box">
                        <div class="exp-title">💡 Pembahasan:</div>
                        <div style="font-size:0.86rem; line-height:1.5; color:var(--text-main);">${escapeHtml(q.pembahasan)}</div>
                    </div>
                ` : ''}
            `;

            elements.questionListContainer.appendChild(card);
        });
    }

    elements.bankSearchInput.addEventListener('input', (e) => {
        renderBankView(e.target.value);
    });

    elements.btnBankBack.addEventListener('click', () => switchView('dashboard'));
    elements.btnBankStartNow.addEventListener('click', () => startModeExam45());

    // ==============================================================
    // 5. HASIL UJIAN & SKOR AKHIR
    // ==============================================================
    let currentFilter = 'all';

    function renderResultView() {
        const session = appState.currentSession;
        if (!session) return;

        let correct = 0;
        let wrong = 0;
        let empty = 0;

        session.questions.forEach(q => {
            const ans = appState.userAnswers[q.id];
            if (!ans) empty++;
            else if (q.correctAnswer && ans.toUpperCase() === q.correctAnswer.toUpperCase()) correct++;
            else wrong++;
        });

        const score = Math.round((correct / session.total) * 100);
        elements.resultScore.textContent = score;

        let grade = 'E';
        let headline = 'Perlu Belajar Ulang';
        let gradeCls = 'grade-e';

        if (score >= 80) { grade = 'A'; headline = 'Sangat Memuaskan (Lulus)'; gradeCls = 'grade-a'; }
        else if (score >= 70) { grade = 'B'; headline = 'Memuaskan (Lulus)'; gradeCls = 'grade-b'; }
        else if (score >= 56) { grade = 'C'; headline = 'Cukup (Lulus)'; gradeCls = 'grade-c'; }
        else if (score >= 40) { grade = 'D'; headline = 'Kurang (Perbaikan)'; gradeCls = 'grade-d'; }

        elements.resultGradeBadge.textContent = `Nilai: ${grade}`;
        elements.resultGradeBadge.className = `grade-pill-foku ${gradeCls}`;
        elements.resultStatusText.textContent = headline;

        elements.resultCorrectCount.textContent = correct;
        elements.resultWrongCount.textContent = wrong;
        elements.resultEmptyCount.textContent = empty;

        const durSec = Math.round(((appState.examEndTime || Date.now()) - appState.examStartTime) / 1000);
        elements.resultDuration.textContent = `${Math.floor(durSec / 60)}m ${durSec % 60}d`;

        renderReviewCards();
    }

    function renderReviewCards() {
        const session = appState.currentSession;
        elements.resultReviewContainer.innerHTML = '';

        session.questions.forEach((q, idx) => {
            const ans = appState.userAnswers[q.id];
            const isCorrect = ans && q.correctAnswer && (ans.toUpperCase() === q.correctAnswer.toUpperCase());
            const isEmpty = !ans;

            if (currentFilter === 'correct' && !isCorrect) return;
            if (currentFilter === 'wrong' && isCorrect) return;

            const card = document.createElement('div');
            let cls = 'review-item-card wrong';
            let tag = '<span class="badge-tag tag-wrong">✗ Salah</span>';

            if (isCorrect) {
                cls = 'review-item-card correct';
                tag = '<span class="badge-tag tag-correct">✓ Benar</span>';
            } else if (isEmpty) {
                cls = 'review-item-card empty';
                tag = '<span class="badge-tag" style="background:var(--warning-light); color:#92400e;">Kosong</span>';
            }

            card.className = cls;

            const keys = q.keys || Object.keys(q.options).sort();
            let optHtml = '';

            keys.forEach(k => {
                const isUser = (ans === k);
                const isKey = (q.correctAnswer && q.correctAnswer.toUpperCase() === k.toUpperCase());

                let style = 'padding:6px 10px; border-radius:8px; margin-bottom:4px; font-size:0.85rem; display:flex; align-items:center; gap:8px;';
                if (isKey) style += ' background:var(--success-light); font-weight:700; color:#065f46;';
                else if (isUser && !isKey) style += ' background:var(--danger-light); text-decoration:line-through; color:#991b1b;';
                else style += ' background:var(--bg-card-subtle); color:var(--text-muted);';

                optHtml += `
                    <div style="${style}">
                        <strong style="min-width:20px;">${k}.</strong>
                        <span>${escapeHtml(q.options[k] || '')}</span>
                        ${isKey ? '<span style="margin-left:auto; font-size:0.75rem;">✓ Kunci</span>' : ''}
                    </div>
                `;
            });

            card.innerHTML = `
                <div class="review-card-top">
                    <strong style="font-size:0.95rem;">Soal No. ${idx + 1}</strong>
                    ${tag}
                </div>
                <div style="font-size:0.95rem; font-weight:600; margin-bottom:10px;">${escapeHtml(q.question)}</div>
                <div style="margin-bottom:10px;">${optHtml}</div>
                <div class="foku-explanation-box">
                    <div class="exp-title">💡 Pembahasan:</div>
                    <div style="font-size:0.86rem; line-height:1.5;">${escapeHtml(q.pembahasan || 'Tidak ada pembahasan khusus.')}</div>
                </div>
            `;

            elements.resultReviewContainer.appendChild(card);
        });
    }

    elements.btnFilterAll.addEventListener('click', () => setFilter('all', elements.btnFilterAll));
    elements.btnFilterWrong.addEventListener('click', () => setFilter('wrong', elements.btnFilterWrong));
    elements.btnFilterCorrect.addEventListener('click', () => setFilter('correct', elements.btnFilterCorrect));

    function setFilter(type, btn) {
        currentFilter = type;
        [elements.btnFilterAll, elements.btnFilterWrong, elements.btnFilterCorrect].forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderReviewCards();
    }

    // Tombol Retake
    elements.btnRetakeAll.addEventListener('click', () => startModeExam45());

    elements.btnRetakeWrong.addEventListener('click', () => {
        const session = appState.currentSession;
        const wrongs = session.questions.filter(q => {
            const ans = appState.userAnswers[q.id];
            return !ans || (q.correctAnswer && ans.toUpperCase() !== q.correctAnswer.toUpperCase());
        });

        if (wrongs.length === 0) {
            alert('Luar biasa! Tidak ada soal yang salah pada latihan ini.');
            return;
        }

        startModeExam45(wrongs);
    });

    elements.btnBackToDashboard.addEventListener('click', () => switchView('dashboard'));

    // ==============================================================
    // 6. ROUTING TABS
    // ==============================================================
    function switchView(tabName) {
        appState.activeTab = tabName;

        elements.sectionDashboard.classList.add('hidden');
        elements.sectionBank.classList.add('hidden');
        elements.sectionExam.classList.add('hidden');
        elements.sectionResult.classList.add('hidden');
        elements.mobileExamBottomBar.classList.add('hidden');
        elements.appBottomNav.classList.remove('hidden');

        [elements.tabNavHome, elements.tabNavFocus, elements.tabNavBank, elements.tabNavGoals].forEach(t => t.classList.remove('active'));

        window.scrollTo({ top: 0, behavior: 'smooth' });

        if (tabName === 'dashboard') {
            elements.sectionDashboard.classList.remove('hidden');
            elements.tabNavHome.classList.add('active');
        } else if (tabName === 'bank') {
            elements.sectionBank.classList.remove('hidden');
            elements.tabNavBank.classList.add('active');
        } else if (tabName === 'exam') {
            elements.sectionExam.classList.remove('hidden');
            elements.mobileExamBottomBar.classList.remove('hidden');
            elements.appBottomNav.classList.add('hidden');
        } else if (tabName === 'result') {
            elements.sectionResult.classList.remove('hidden');
            elements.tabNavGoals.classList.add('active');
        }
    }

    elements.tabNavHome.addEventListener('click', () => switchView('dashboard'));
    elements.tabNavFocus.addEventListener('click', () => {
        if (appState.currentSession) {
            switchView('exam');
        } else {
            startModeExam45();
        }
    });
    elements.tabNavBank.addEventListener('click', () => {
        if (appState.questionBank.length > 0) {
            startModeKisiKisi();
        } else {
            alert('Silakan upload file PDF kisi-kisi atau pilih bank soal terlebih dahulu!');
        }
    });
    elements.tabNavGoals.addEventListener('click', () => {
        if (appState.currentSession && appState.examEndTime) {
            switchView('result');
        } else {
            alert('Belum ada riwayat hasil ujian. Selesaikan minimal 1 sesi latihan untuk melihat skor!');
        }
    });

    // ==============================================================
    // HELPER FUNCTIONS
    // ==============================================================
    function escapeHtml(t) {
        if (!t) return '';
        const m = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return t.replace(/[&<>"']/g, c => m[c]);
    }

    function shuffleArray(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function padZero(n) {
        return n < 10 ? '0' + n : n;
    }
});
