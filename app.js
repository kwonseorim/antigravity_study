// ShareSpot App Frontend Logic
document.addEventListener('DOMContentLoaded', () => {
  // --- State Variables ---
  let currentUser = null;
  let activeMap = null;
  let markers = [];
  let verificationCode = null;
  let tempEmail = null;
  let countdownInterval = null;

  // --- Elements ---
  const pages = {
    auth: document.getElementById('auth-page'),
    map: document.getElementById('map-page'),
    mypage: document.getElementById('mypage-page')
  };

  const nav = document.getElementById('app-nav');
  const navItems = {
    map: document.getElementById('nav-map'),
    qr: document.getElementById('nav-qr-btn'),
    mypage: document.getElementById('nav-mypage')
  };

  // Auth elements
  const loginPanel = document.getElementById('login-form-panel');
  const signupPanel = document.getElementById('signup-form-panel');
  const btnGoToSignup = document.getElementById('go-to-signup');
  const btnGoToLogin = document.getElementById('go-to-login');
  
  const loginIdInput = document.getElementById('login-id');
  const loginPwInput = document.getElementById('login-pw');
  const btnLoginSubmit = document.getElementById('btn-login-submit');

  const signupIdInput = document.getElementById('signup-id');
  const signupEmailInput = document.getElementById('signup-email');
  const btnSendCode = document.getElementById('btn-send-code');
  const codeInputGroup = document.getElementById('code-input-group');
  const signupCodeInput = document.getElementById('signup-code');
  const btnVerifyCode = document.getElementById('btn-verify-code');
  const signupStep2 = document.getElementById('signup-step-2');
  const signupPwInput = document.getElementById('signup-pw');
  const termsAgree = document.getElementById('terms-agree');
  const btnSignupSubmit = document.getElementById('btn-signup-submit');

  const btnLogout = document.getElementById('btn-logout');

  // Map elements
  const searchInput = document.getElementById('spot-search');
  const spotsContainer = document.getElementById('spots-list-container');
  const spotDetailsPanel = document.getElementById('spot-details-panel');
  const btnCloseSpotDetails = document.getElementById('btn-close-spot-details');
  const detailSpotName = document.getElementById('detail-spot-name');
  const detailSpotHours = document.getElementById('detail-spot-hours');
  const detailInventoryList = document.getElementById('detail-inventory-list');
  const btnSpotRent = document.getElementById('btn-spot-rent');
  let selectedSpotId = null;

  // Mypage elements
  const mypageUserId = document.getElementById('mypage-user-id');
  const mypageUserEmail = document.getElementById('mypage-user-email');
  const mypageMannerTemp = document.getElementById('mypage-manner-temp');
  const mypageMannerBar = document.getElementById('mypage-manner-bar');
  const activeRentalsContainer = document.getElementById('active-rentals-container');
  const historyContainer = document.getElementById('history-container');

  // Modal elements
  const scanModal = document.getElementById('scan-modal');
  const scanModalTitle = document.getElementById('scan-modal-title');
  const manualQrInput = document.getElementById('manual-qr-input');
  const btnCloseScan = document.getElementById('btn-close-scan');
  const btnManualSubmit = document.getElementById('btn-manual-submit');
  let scanMode = 'RENT'; // 'RENT' or 'RETURN'
  let returnEquipmentId = null; // Stored when scanning for return

  // Toast
  const toastEl = document.getElementById('toast');
  const toastIcon = document.getElementById('toast-icon');
  const toastMsg = document.getElementById('toast-message');

  // Email Console elements
  const emailConsole = document.getElementById('email-console');
  const emailConsoleBtn = document.getElementById('email-console-btn');
  const btnCloseEmail = document.getElementById('btn-close-email');
  const emailLogsList = document.getElementById('email-logs-list');
  const btnTriggerScheduler = document.getElementById('btn-trigger-scheduler');

  // --- Core Routing/Navigation ---
  function navigateTo(pageId) {
    Object.keys(pages).forEach(key => {
      if (key === pageId) {
        pages[key].classList.add('active');
      } else {
        pages[key].classList.remove('active');
      }
    });

    // Update bottom nav active state
    Object.keys(navItems).forEach(key => {
      if (key === pageId) {
        navItems[key].classList.add('active');
      } else {
        navItems[key].classList.remove('active');
      }
    });

    if (pageId === 'map') {
      // Leaflet requires map invalidateSize when showing a hidden container
      setTimeout(() => {
        if (activeMap) activeMap.invalidateSize();
      }, 300);
      renderSpotsList();
    } else if (pageId === 'mypage') {
      renderMyPage();
    }
  }

  // --- Toast Notification Helper ---
  function showToast(message, type = 'success') {
    toastMsg.textContent = message;
    
    // Class/Icon mapping
    toastEl.className = `toast toast-${type} active`;
    if (type === 'success') {
      toastIcon.className = 'fa-solid fa-circle-check';
    } else if (type === 'error') {
      toastIcon.className = 'fa-solid fa-circle-exclamation';
    } else {
      toastIcon.className = 'fa-solid fa-triangle-exclamation';
    }

    setTimeout(() => {
      toastEl.classList.remove('active');
    }, 3000);
  }

  // --- Leaflet Map Setup ---
  function initMap() {
    if (activeMap) return;

    // Centered around simulated campus
    const campusCenter = [37.5580, 126.9982];
    activeMap = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView(campusCenter, 16);

    // Premium light style tiles from CartoDB (Positron)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 20
    }).addTo(activeMap);

    // Custom Icon for Leaflet to avoid broken image pin URLs in file:// protocol
    const customIcon = L.divIcon({
      className: 'custom-marker',
      html: '<div class="marker-pin"><i class="fa-solid fa-location-dot"></i></div>',
      iconSize: [30, 30],
      iconAnchor: [15, 30]
    });

    // Load spots and render markers
    const spots = DB.getSpots();
    spots.forEach(spot => {
      const marker = L.marker([spot.latitude, spot.longitude], { icon: customIcon }).addTo(activeMap);
      
      // Custom popup link
      marker.on('click', () => {
        openSpotDetails(spot.spot_id);
      });
      
      markers.push({ spotId: spot.spot_id, marker });
    });
  }

  // --- Spot Details Panel ---
  function openSpotDetails(spotId) {
    selectedSpotId = spotId;
    const spot = DB.getSpot(spotId);
    if (!spot) return;

    detailSpotName.textContent = spot.spot_name;
    detailSpotHours.innerHTML = `<i class="fa-regular fa-clock"></i> ${spot.operating_hours}`;

    const items = DB.getEquipmentBySpot(spotId);
    const umbrellas = items.filter(e => e.item_type === 'UMBRELLA');
    const batteries = items.filter(e => e.item_type === 'BATTERY');

    detailInventoryList.innerHTML = `
      <div class="detail-inventory-row">
        <span class="detail-inventory-name"><i class="fa-solid fa-umbrella" style="color:#38bdf8;"></i> 공유 우산</span>
        <span class="detail-inventory-qty ${umbrellas.length > 0 ? 'available' : 'unavailable'}">
          ${umbrellas.length > 0 ? `${umbrellas.length}개 대여가능` : '대여 불가능'}
        </span>
      </div>
      <div class="detail-inventory-row">
        <span class="detail-inventory-name"><i class="fa-solid fa-battery-three-quarters" style="color:#34d399;"></i> 보조 배터리</span>
        <span class="detail-inventory-qty ${batteries.length > 0 ? 'available' : 'unavailable'}">
          ${batteries.length > 0 ? `${batteries.length}개 대여가능` : '대여 불가능'}
        </span>
      </div>
    `;

    // Disable rent button if zero items
    if (items.length === 0) {
      btnSpotRent.disabled = true;
      btnSpotRent.style.opacity = '0.5';
    } else {
      btnSpotRent.disabled = false;
      btnSpotRent.style.opacity = '1';
    }

    spotDetailsPanel.classList.add('active');
  }

  btnCloseSpotDetails.addEventListener('click', () => {
    spotDetailsPanel.classList.remove('active');
  });

  btnSpotRent.addEventListener('click', () => {
    if (!currentUser) return;
    
    // Check manner temp before opening scan
    if (currentUser.manner_temp < 30.0) {
      showToast("매너 온도 미달로 서비스 이용이 동결되었습니다.", "error");
      return;
    }

    spotDetailsPanel.classList.remove('active');
    openScanModal('RENT');
  });

  // --- Search & Listing ---
  function renderSpotsList() {
    const searchVal = searchInput.value.toLowerCase();
    const spots = DB.getSpots();
    const equipment = DB.getEquipment();

    spotsContainer.innerHTML = '';

    const filteredSpots = spots.filter(s => s.spot_name.toLowerCase().includes(searchVal));

    if (filteredSpots.length === 0) {
      spotsContainer.innerHTML = '<div style="color:var(--text-secondary); text-align:center; padding: 20px;">검색 결과가 없습니다.</div>';
      return;
    }

    filteredSpots.forEach(spot => {
      const spotEq = equipment.filter(e => e.current_spot_id === spot.spot_id && e.status === 'AVAILABLE');
      const umbs = spotEq.filter(e => e.item_type === 'UMBRELLA').length;
      const bats = spotEq.filter(e => e.item_type === 'BATTERY').length;

      const card = document.createElement('div');
      card.className = 'spot-card glass-panel';
      card.innerHTML = `
        <div class="spot-card-header">
          <span class="spot-title">${spot.spot_name}</span>
          <span class="spot-badge"><i class="fa-regular fa-clock"></i> ${spot.operating_hours}</span>
        </div>
        <div class="spot-inventory">
          <div class="inventory-item ${umbs > 0 ? 'available' : 'unavailable'}">
            <i class="fa-solid fa-umbrella"></i> 우산 [${umbs}/5]
          </div>
          <div class="inventory-item ${bats > 0 ? 'available' : 'unavailable'}">
            <i class="fa-solid fa-battery-three-quarters"></i> 배터리 [${bats}/5]
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        // Pan map to spot
        activeMap.setView([spot.latitude, spot.longitude], 17);
        openSpotDetails(spot.spot_id);
      });

      spotsContainer.appendChild(card);
    });
  }

  searchInput.addEventListener('input', renderSpotsList);

  // --- QR Scanner / Manual ID entry ---
  function openScanModal(mode, eqId = null) {
    scanMode = mode;
    returnEquipmentId = eqId;
    
    manualQrInput.value = '';
    
    if (mode === 'RENT') {
      scanModalTitle.innerHTML = '<i class="fa-solid fa-camera"></i> 대여 QR 스캔';
      // Suggest available equipment IDs for convenience
      const availableEqs = DB.getEquipmentBySpot(selectedSpotId || 1);
      if (availableEqs.length > 0) {
        manualQrInput.placeholder = `기기 일련번호 입력 (추천: ${availableEqs[0].equipment_id})`;
      } else {
        manualQrInput.placeholder = "기기 일련번호 입력 (예: EQ-UMB-01)";
      }
    } else {
      scanModalTitle.innerHTML = '<i class="fa-solid fa-camera"></i> 반납 QR 스캔';
      manualQrInput.placeholder = "반납 거치대 ID 입력 (1 ~ 3 중 입력)";
    }

    scanModal.classList.add('active');
  }

  btnCloseScan.addEventListener('click', () => {
    scanModal.classList.remove('active');
  });

  btnManualSubmit.addEventListener('click', () => {
    const inputVal = manualQrInput.value.trim().toUpperCase();
    if (!inputVal) {
      showToast("일련번호를 입력해주세요.", "error");
      return;
    }

    if (scanMode === 'RENT') {
      // Perform Rental
      const res = DB.rentItem(currentUser.user_id, inputVal);
      if (res.success) {
        showToast("대여가 정상적으로 체결되었습니다!", "success");
        scanModal.classList.remove('active');
        navigateTo('mypage');
        renderEmailLogs();
      } else {
        showToast(res.message, "error");
      }
    } else {
      // Perform Return
      // inputVal should be spotId (1, 2, or 3)
      const spotId = parseInt(inputVal);
      if (isNaN(spotId) || spotId < 1 || spotId > 3) {
        showToast("올바른 반납 거치대 ID (1, 2, 3 중 하나)를 입력해주세요.", "error");
        return;
      }

      const res = DB.returnItem(currentUser.user_id, returnEquipmentId, spotId);
      if (res.success) {
        if (res.isLate) {
          showToast(`반납이 지연되었습니다. 연체 패널티로 매너 온도가 1°C 감점되었습니다. (현재: ${res.mannerTemp}°C)`, "warning");
        } else {
          showToast(`정상 반납되었습니다! 매너 온도 +0.5°C 상승 (현재: ${res.mannerTemp}°C)`, "success");
        }
        
        // Refresh User object
        currentUser = DB.getUser(currentUser.user_id);
        
        scanModal.classList.remove('active');
        navigateTo('mypage');
        renderEmailLogs();
      } else {
        showToast(res.message, "error");
      }
    }
  });

  // --- My Page Rendering & Countdown Timers ---
  function renderMyPage() {
    if (!currentUser) return;

    mypageUserId.textContent = `${currentUser.user_id} (학번)`;
    mypageUserEmail.textContent = currentUser.email;
    mypageMannerTemp.textContent = `${currentUser.manner_temp.toFixed(1)}°C`;
    
    // Manner bar calculations
    const percent = Math.min(100, Math.max(0, currentUser.manner_temp));
    mypageMannerBar.style.width = `${percent}%`;

    // Dynamic color gradient shifts based on temperature
    if (currentUser.manner_temp < 30) {
      mypageMannerBar.style.background = 'var(--danger)';
    } else if (currentUser.manner_temp < 36.5) {
      mypageMannerBar.style.background = 'var(--warning)';
    } else {
      mypageMannerBar.style.background = 'var(--success)';
    }

    // Active Rentals
    const transactions = DB.getTransactions();
    const activeRentals = transactions.filter(t => t.user_id === currentUser.user_id && t.status === 'RENTED');

    activeRentalsContainer.innerHTML = '';
    if (activeRentals.length === 0) {
      activeRentalsContainer.innerHTML = `
        <div class="glass-panel" style="padding:20px; text-align:center; color:var(--text-secondary); font-size:14px;">
          <i class="fa-solid fa-info-circle" style="margin-bottom:8px; display:block; font-size:20px;"></i>
          현재 대여 중인 물품이 없습니다.
        </div>
      `;
    } else {
      activeRentals.forEach(tx => {
        const eq = DB.getEquipmentById(tx.equipment_id);
        const rentSpot = DB.getSpot(tx.rent_spot_id);
        const card = document.createElement('div');
        card.className = 'rental-card glass-panel';
        
        card.innerHTML = `
          <div class="rental-header">
            <span class="rental-title">
              <i class="${eq.item_type === 'UMBRELLA' ? 'fa-solid fa-umbrella' : 'fa-solid fa-battery-three-quarters'}"></i> 
              ${eq.item_type === 'UMBRELLA' ? '공유 우산' : '보조 배터리'} (${tx.equipment_id})
            </span>
            <span class="rental-timer" id="timer-${tx.transaction_id}">
              <i class="fa-solid fa-hourglass-half"></i> 계산 중...
            </span>
          </div>
          <div class="rental-meta">
            대여 장소: ${rentSpot ? rentSpot.spot_name : '알 수 없음'}<br>
            대여 일시: ${new Date(tx.rent_time).toLocaleString()}
          </div>
          <div style="display:flex; gap:8px; margin-top:14px;">
            <button class="btn btn-danger" style="padding:8px 12px; font-size:13px; font-weight:500;" id="btn-return-${tx.transaction_id}">반납하기</button>
            <button class="btn btn-secondary" style="padding:8px 12px; font-size:13px; font-weight:500;" id="btn-fast-forward-${tx.transaction_id}">
              <i class="fa-solid fa-forward"></i> 25시간 후 모사 (연체 테스트)
            </button>
          </div>
        `;

        activeRentalsContainer.appendChild(card);

        // Bind return click
        document.getElementById(`btn-return-${tx.transaction_id}`).addEventListener('click', () => {
          openScanModal('RETURN', tx.equipment_id);
        });

        // Fast forward testing helper
        document.getElementById(`btn-fast-forward-${tx.transaction_id}`).addEventListener('click', () => {
          const txs = DB.getTransactions();
          const target = txs.find(t => t.transaction_id === tx.transaction_id);
          if (target) {
            // Subtract 25 hours from rent time
            const oldDate = new Date(target.rent_time);
            oldDate.setHours(oldDate.getHours() - 25);
            target.rent_time = oldDate.toISOString();
            DB.saveTransactions(txs);
            showToast("대여 시간이 25시간 이전으로 변경되었습니다! (스케줄러/반납 시 연체 효과 적용)", "warning");
            renderMyPage();
          }
        });
      });

      startCountdownTimers(activeRentals);
    }

    // History logs
    const history = transactions.filter(t => t.user_id === currentUser.user_id && t.status !== 'RENTED');
    historyContainer.innerHTML = '';
    
    if (history.length === 0) {
      historyContainer.innerHTML = '<div style="color:var(--text-secondary); text-align:center; padding:12px; font-size:12px;">대여/반납 이력이 없습니다.</div>';
    } else {
      // Show newest first
      history.slice().reverse().forEach(h => {
        const eq = DB.getEquipmentById(h.equipment_id);
        const startSpot = DB.getSpot(h.rent_spot_id);
        const endSpot = DB.getSpot(h.return_spot_id);
        
        const card = document.createElement('div');
        card.className = 'history-card glass-panel';
        card.innerHTML = `
          <div class="history-info">
            <span class="history-title">
              ${eq.item_type === 'UMBRELLA' ? '우산' : '배터리'} (${h.equipment_id})
            </span>
            <span class="history-date">
              ${startSpot ? startSpot.spot_name : '출발'} ➔ ${endSpot ? endSpot.spot_name : '도착'}<br>
              ${new Date(h.rent_time).toLocaleDateString()} ~ ${new Date(h.return_time).toLocaleDateString()}
            </span>
          </div>
          <span class="history-badge ${h.status === 'RETURNED_ONTIME' ? 'badge-ontime' : 'badge-late'}">
            ${h.status === 'RETURNED_ONTIME' ? '정시반납' : '지연반납'}
          </span>
        `;
        historyContainer.appendChild(card);
      });
    }
  }

  function startCountdownTimers(rentals) {
    if (countdownInterval) clearInterval(countdownInterval);

    function tick() {
      const now = new Date();
      rentals.forEach(tx => {
        const timerEl = document.getElementById(`timer-${tx.transaction_id}`);
        if (!timerEl) return;

        const rentTime = new Date(tx.rent_time);
        const deadline = new Date(rentTime.getTime() + 24 * 60 * 60 * 1000);
        const diffMs = deadline - now;

        if (diffMs <= 0) {
          timerEl.textContent = "연체됨";
          timerEl.style.color = 'var(--danger)';
        } else {
          const totalSecs = Math.floor(diffMs / 1000);
          const hrs = Math.floor(totalSecs / 3600);
          const mins = Math.floor((totalSecs % 3600) / 60);
          const secs = totalSecs % 60;
          timerEl.innerHTML = `<i class="fa-solid fa-hourglass-half"></i> ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
          
          if (hrs < 2) {
            timerEl.style.color = 'var(--warning)';
          } else {
            timerEl.style.color = 'var(--success)';
          }
        }
      });
    }

    tick();
    countdownInterval = setInterval(tick, 1000);
  }

  // --- Auth Handlers ---
  btnGoToSignup.addEventListener('click', () => {
    loginPanel.style.display = 'none';
    signupPanel.style.display = 'block';
  });

  btnGoToLogin.addEventListener('click', () => {
    signupPanel.style.display = 'none';
    loginPanel.style.display = 'block';
  });

  // Verification code sending
  btnSendCode.addEventListener('click', () => {
    const studentId = signupIdInput.value.trim();
    const email = signupEmailInput.value.trim();

    if (!studentId || studentId.length !== 10) {
      showToast("학번 10자리를 정확히 입력하세요.", "error");
      return;
    }
    if (!email || !email.endsWith('.ac.kr')) {
      showToast("인증은 @*.ac.kr 도메인 이메일로만 가능합니다.", "error");
      return;
    }

    // Generate mock verification code
    verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    tempEmail = email;

    // Send mock email
    DB.logEmail(email, "[ShareSpot] 학생 인증 번호 안내", `ShareSpot 서비스 가입을 위한 인증번호는 [${verificationCode}] 입니다. 화면에 입력하여 인증을 진행해주세요.`);
    
    showToast("인증 메일이 발송되었습니다! 우측 하단 이메일 수신함에서 인증코드를 확인해 주세요.", "warning");
    codeInputGroup.style.display = 'block';
    renderEmailLogs();
    
    // Open email console automatically for UX
    emailConsole.classList.add('active');
  });

  btnVerifyCode.addEventListener('click', () => {
    const code = signupCodeInput.value.trim();
    if (code === verificationCode) {
      showToast("학생 인증에 성공하였습니다!", "success");
      codeInputGroup.style.display = 'none';
      signupStep2.style.display = 'block';
      signupIdInput.disabled = true;
      signupEmailInput.disabled = true;
      btnSendCode.disabled = true;
    } else {
      showToast("인증 번호가 일치하지 않습니다.", "error");
    }
  });

  btnSignupSubmit.addEventListener('click', () => {
    const studentId = signupIdInput.value.trim();
    const password = signupPwInput.value.trim();
    const agree = termsAgree.checked;

    if (!password || password.length < 6) {
      showToast("비밀번호는 최소 6자 이상이어야 합니다.", "error");
      return;
    }
    if (!agree) {
      showToast("이용 정책 및 동의 약관에 체크해주세요.", "error");
      return;
    }

    const res = DB.addUser(studentId, password, tempEmail);
    if (res.success) {
      showToast("회원가입이 완료되었습니다! 가입한 정보로 로그인해주세요.", "success");
      signupPanel.style.display = 'none';
      loginPanel.style.display = 'block';
      
      // Prefill login form
      loginIdInput.value = studentId;
      loginPwInput.value = '';
    } else {
      showToast(res.message, "error");
    }
  });

  btnLoginSubmit.addEventListener('click', () => {
    const id = loginIdInput.value.trim();
    const pw = loginPwInput.value.trim();

    if (id.length !== 10) {
      showToast("학번 10자리를 정확히 입력하세요.", "error");
      return;
    }

    const user = DB.getUser(id);
    if (user && user.password === pw) {
      currentUser = user;
      showToast("로그인 성공!", "success");
      
      // Show core layout
      nav.style.display = 'grid';
      navigateTo('map');
      initMap();
    } else {
      showToast("학번 또는 비밀번호가 올바르지 않습니다.", "error");
    }
  });

  btnLogout.addEventListener('click', () => {
    currentUser = null;
    if (countdownInterval) clearInterval(countdownInterval);
    nav.style.display = 'none';
    loginIdInput.value = '';
    loginPwInput.value = '';
    navigateTo('auth');
    showToast("로그아웃 되었습니다.", "success");
  });

  // --- Nav item bindings ---
  navItems.map.addEventListener('click', () => navigateTo('map'));
  navItems.mypage.addEventListener('click', () => navigateTo('mypage'));
  navItems.qr.addEventListener('click', () => {
    if (!currentUser) return;
    
    // Scan button opens QR modal. If user was viewing a spot, default to that spot's rent flow.
    // Otherwise open default scan flow.
    openScanModal('RENT');
  });

  // --- Email Console / Debugger Tool ---
  emailConsoleBtn.addEventListener('click', () => {
    emailConsole.classList.toggle('active');
  });

  btnCloseEmail.addEventListener('click', () => {
    emailConsole.classList.remove('active');
  });

  btnTriggerScheduler.addEventListener('click', () => {
    DB.runScheduler();
    showToast("백엔드 스케줄러가 구동되어 미반납/경고 이메일 대상자를 조회했습니다.", "success");
    renderEmailLogs();
    
    // Refresh UI in case manner temp or transaction status changed
    if (currentUser) {
      currentUser = DB.getUser(currentUser.user_id);
      renderMyPage();
    }
  });

  function renderEmailLogs() {
    const logs = DB.getEmailLogs();
    emailLogsList.innerHTML = '';

    if (logs.length === 0) {
      emailLogsList.innerHTML = `
        <div class="empty-logs">
          <i class="fa-regular fa-envelope-open" style="font-size: 24px;"></i>
          전송된 이메일 알림이 없습니다.
        </div>
      `;
      return;
    }

    logs.forEach(log => {
      const item = document.createElement('div');
      item.className = 'email-log-item';
      item.innerHTML = `
        <h4>${log.subject}</h4>
        <div class="email-log-meta">수신: ${log.to} | 발송: ${new Date(log.timestamp).toLocaleTimeString()}</div>
        <div class="email-log-body">${log.body}</div>
      `;
      emailLogsList.appendChild(item);
    });
  }

  // Init email logs in debugger panel on load
  renderEmailLogs();
});
