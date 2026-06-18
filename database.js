// Client-side Database Mock utilizing LocalStorage for ShareSpot
const DB = {
  init() {
    if (!localStorage.getItem('sharespot_initialized')) {
      this.seed();
    }
  },

  seed() {
    // Seed Spots
    const spots = [
      { spot_id: 1, spot_name: "학생회관 1층 로비", latitude: 37.5582, longitude: 126.9981, operating_hours: "09:00 ~ 22:00" },
      { spot_id: 2, spot_name: "중앙도서관 2층 로비", latitude: 37.5588, longitude: 126.9995, operating_hours: "24시간 운영" },
      { spot_id: 3, spot_name: "신공학관 1층 무인함 옆", latitude: 37.5571, longitude: 126.9972, operating_hours: "08:00 ~ 21:00" }
    ];
    localStorage.setItem('sharespot_spots', JSON.stringify(spots));

    // Seed Equipment
    const equipment = [];
    // Umbrellas: EQ-UMB-01..10
    for (let i = 1; i <= 10; i++) {
      const id = `EQ-UMB-${String(i).padStart(2, '0')}`;
      const spotId = (i % 3) + 1;
      equipment.push({ equipment_id: id, item_type: 'UMBRELLA', current_spot_id: spotId, status: 'AVAILABLE' });
    }
    // Chargers: EQ-BAT-01..10
    for (let i = 1; i <= 10; i++) {
      const id = `EQ-BAT-${String(i).padStart(2, '0')}`;
      const spotId = ((i + 1) % 3) + 1;
      equipment.push({ equipment_id: id, item_type: 'BATTERY', current_spot_id: spotId, status: 'AVAILABLE' });
    }
    localStorage.setItem('sharespot_equipment', JSON.stringify(equipment));

    // Seed Users
    const users = [
      {
        user_id: "2020123456",
        password: "password123!", // Plain text for demo simplicity, or simple hash
        email: "test@univ.ac.kr",
        manner_temp: 36.5,
        frozen_until: null,
        created_at: new Date().toISOString()
      }
    ];
    localStorage.setItem('sharespot_users', JSON.stringify(users));

    // Seed Transactions
    localStorage.setItem('sharespot_transactions', JSON.stringify([]));

    // Seed Mock Email Log
    localStorage.setItem('sharespot_email_logs', JSON.stringify([]));

    localStorage.setItem('sharespot_initialized', 'true');
    console.log("Mock Database initialized in localStorage.");
  },

  // --- Users ---
  getUsers() {
    return JSON.parse(localStorage.getItem('sharespot_users') || '[]');
  },

  saveUsers(users) {
    localStorage.setItem('sharespot_users', JSON.stringify(users));
  },

  getUser(userId) {
    return this.getUsers().find(u => u.user_id === userId);
  },

  addUser(userId, password, email) {
    const users = this.getUsers();
    if (users.some(u => u.user_id === userId)) return { success: false, message: "이미 존재하는 학번입니다." };
    if (users.some(u => u.email === email)) return { success: false, message: "이미 가입된 이메일입니다." };

    const newUser = {
      user_id: userId,
      password: password,
      email: email,
      manner_temp: 36.5,
      frozen_until: null,
      created_at: new Date().toISOString()
    };
    users.push(newUser);
    this.saveUsers(users);
    return { success: true, user: newUser };
  },

  updateUser(updatedUser) {
    const users = this.getUsers();
    const index = users.findIndex(u => u.user_id === updatedUser.user_id);
    if (index !== -1) {
      users[index] = updatedUser;
      this.saveUsers(users);
      return true;
    }
    return false;
  },

  // --- Spots ---
  getSpots() {
    return JSON.parse(localStorage.getItem('sharespot_spots') || '[]');
  },

  getSpot(spotId) {
    return this.getSpots().find(s => s.spot_id === parseInt(spotId));
  },

  // --- Equipment ---
  getEquipment() {
    return JSON.parse(localStorage.getItem('sharespot_equipment') || '[]');
  },

  saveEquipment(equipment) {
    localStorage.setItem('sharespot_equipment', JSON.stringify(equipment));
  },

  getEquipmentById(eqId) {
    return this.getEquipment().find(e => e.equipment_id === eqId);
  },

  getEquipmentBySpot(spotId) {
    return this.getEquipment().filter(e => e.current_spot_id === parseInt(spotId) && e.status === 'AVAILABLE');
  },

  // --- Transactions ---
  getTransactions() {
    return JSON.parse(localStorage.getItem('sharespot_transactions') || '[]');
  },

  saveTransactions(txs) {
    localStorage.setItem('sharespot_transactions', JSON.stringify(txs));
  },

  // --- Email Logs ---
  getEmailLogs() {
    return JSON.parse(localStorage.getItem('sharespot_email_logs') || '[]');
  },

  logEmail(to, subject, body) {
    const logs = this.getEmailLogs();
    logs.unshift({
      to,
      subject,
      body,
      timestamp: new Date().toISOString()
    });
    localStorage.setItem('sharespot_email_logs', JSON.stringify(logs));
    console.log(`[EMAIL SENT TO ${to}] Subj: ${subject} | Body: ${body}`);
  },

  // --- Rental Process ---
  rentItem(userId, eqId) {
    const user = this.getUser(userId);
    if (!user) return { success: false, message: "사용자를 찾을 수 없습니다." };

    // Check Lockout
    if (user.frozen_until) {
      const freezeEnd = new Date(user.frozen_until);
      if (freezeEnd > new Date()) {
        const dateStr = freezeEnd.toLocaleDateString();
        return { success: false, message: `매너 온도가 30°C 미만으로 떨어져 서비스 이용이 동결되었습니다. (대여 제한 기간: ~${dateStr})` };
      } else {
        // Unfreeze
        user.frozen_until = null;
        user.manner_temp = 30.5;
        this.updateUser(user);
      }
    }

    if (user.manner_temp < 30.0) {
      const freezeEnd = new Date();
      freezeEnd.setDate(freezeEnd.getDate() + 7);
      user.frozen_until = freezeEnd.toISOString();
      this.updateUser(user);
      return { success: false, message: `매너 온도가 30°C 미만으로 떨어져 서비스 이용이 동결되었습니다. (대여 제한 기간: ~${freezeEnd.toLocaleDateString()})` };
    }

    const eq = this.getEquipmentById(eqId);
    if (!eq) return { success: false, message: "물품을 찾을 수 없습니다." };
    if (eq.status !== 'AVAILABLE') return { success: false, message: "현재 대여 불가능한 물품입니다." };

    // Check concurrent rental limit (1 item per type, max 2 total)
    const activeTxs = this.getTransactions().filter(t => t.user_id === userId && t.status === 'RENTED');
    if (activeTxs.length >= 2) {
      return { success: false, message: "최대 2개 물품만 동시에 대여할 수 있습니다." };
    }
    if (activeTxs.some(t => {
      const activeEq = this.getEquipmentById(t.equipment_id);
      return activeEq && activeEq.item_type === eq.item_type;
    })) {
      return { success: false, message: `이미 동일한 품목(${eq.item_type === 'UMBRELLA' ? '우산' : '보조배터리'})을 대여 중입니다. 품목당 1개만 가능합니다.` };
    }

    const spotId = eq.current_spot_id;

    // Update equipment
    const equipment = this.getEquipment();
    const eqIdx = equipment.findIndex(e => e.equipment_id === eqId);
    equipment[eqIdx].status = 'RENTED';
    equipment[eqIdx].current_spot_id = null;
    this.saveEquipment(equipment);

    // Create Transaction
    const txs = this.getTransactions();
    const newTx = {
      transaction_id: txs.length + 1,
      user_id: userId,
      equipment_id: eqId,
      rent_spot_id: spotId,
      rent_time: new Date().toISOString(),
      return_spot_id: null,
      return_time: null,
      status: 'RENTED',
      notified_22h: 0
    };
    txs.push(newTx);
    this.saveTransactions(txs);

    this.logEmail(user.email, "[ShareSpot] 대여 완료 안내", `${eq.item_type === 'UMBRELLA' ? '우산' : '보조배터리'} (${eqId}) 대여가 성공적으로 처리되었습니다. 반납 기한은 24시간 후인 ${new Date(new Date().getTime() + 24*60*60*1000).toLocaleString()} 입니다.`);

    return { success: true, transaction: newTx };
  },

  // --- Return Process ---
  returnItem(userId, eqId, returnSpotId) {
    const user = this.getUser(userId);
    if (!user) return { success: false, message: "사용자를 찾을 수 없습니다." };

    const txs = this.getTransactions();
    const txIdx = txs.findIndex(t => t.user_id === userId && t.equipment_id === eqId && t.status === 'RENTED');
    if (txIdx === -1) return { success: false, message: "대여 내역을 찾을 수 없습니다." };

    const tx = txs[txIdx];
    const rentTime = new Date(tx.rent_time);
    const returnTime = new Date();
    const diffHours = (returnTime - rentTime) / (1000 * 60 * 60);

    let isLate = diffHours > 24;
    let tempChange = 0;

    if (isLate) {
      tempChange = -1.0;
      tx.status = 'RETURNED_LATE';
    } else {
      tempChange = +0.5;
      tx.status = 'RETURNED_ONTIME';
    }

    tx.return_spot_id = parseInt(returnSpotId);
    tx.return_time = returnTime.toISOString();
    this.saveTransactions(txs);

    // Update equipment
    const equipment = this.getEquipment();
    const eqIdx = equipment.findIndex(e => e.equipment_id === eqId);
    equipment[eqIdx].status = 'AVAILABLE';
    equipment[eqIdx].current_spot_id = parseInt(returnSpotId);
    this.saveEquipment(equipment);

    // Update user manner temperature
    user.manner_temp = Math.max(0, Math.min(99, user.manner_temp + tempChange));
    user.manner_temp = Math.round(user.manner_temp * 10) / 10; // decimal rounding

    // Check if new temperature triggers freeze
    if (user.manner_temp < 30.0 && !user.frozen_until) {
      const freezeEnd = new Date();
      freezeEnd.setDate(freezeEnd.getDate() + 7);
      user.frozen_until = freezeEnd.toISOString();
    }

    this.updateUser(user);

    const spot = this.getSpot(returnSpotId);
    this.logEmail(user.email, "[ShareSpot] 반납 완료 안내", `대여하신 물품 (${eqId})이 ${spot ? spot.spot_name : '거치대'}로 정상 반납 처리되었습니다. 매너 온도가 ${tempChange > 0 ? '+' : ''}${tempChange}°C 변동하여 현재 ${user.manner_temp}°C 입니다.`);

    return { success: true, isLate, mannerTemp: user.manner_temp, frozenUntil: user.frozen_until };
  },

  // --- Background Scheduler Simulation ---
  runScheduler() {
    const txs = this.getTransactions();
    const now = new Date();
    let updated = false;

    txs.forEach(tx => {
      if (tx.status === 'RENTED') {
        const rentTime = new Date(tx.rent_time);
        const diffHours = (now - rentTime) / (1000 * 60 * 60);
        const user = this.getUser(tx.user_id);

        if (!user) return;

        // 22h warning
        if (diffHours >= 22 && diffHours < 24 && tx.notified_22h === 0) {
          tx.notified_22h = 1;
          updated = true;
          this.logEmail(user.email, "[ShareSpot] 물품 반납 마감 2시간 전 안내", `대여하신 물품 (${tx.equipment_id})의 반납 기한이 2시간 남았습니다. 가까운 거치대에 반납을 완료해주세요.`);
        }

        // 24h overdue check (but we don't return automatically, we just notify once daily or notify once they exceed 24 hours. Wait, if it exceeds 24h, the transaction is marked as overdue warning)
        if (diffHours >= 24 && tx.notified_22h === 1) {
          tx.notified_22h = 2; // Marked as overdue notified
          updated = true;
          this.logEmail(user.email, "[ShareSpot] 대여 물품 연체 경고 안내", `대여하신 물품 (${tx.equipment_id})이 반납 기한(24시간)을 초과하여 연체 상태가 되었습니다. 매너 온도가 반납 시 차감되오니 신속히 반납해 주십시오.`);
        }
      }
    });

    if (updated) {
      this.saveTransactions(txs);
    }
  }
};

// Auto initialize
DB.init();
