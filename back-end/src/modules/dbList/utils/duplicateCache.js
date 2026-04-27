// modules/dbList/utils/duplicateCache.js
const fs = require('fs').promises;
const path = require('path');
const prisma = require("../../../lib/prisma");


// JSON 캐시 파일 경로
const CACHE_DIR = path.join(__dirname, '../cache');
const CACHE_FILE = path.join(CACHE_DIR, 'duplicate_cache.json');
const RECENT_LIMIT = 1000; // 최근 1000개만 DB 조회

// 타임스탬프 로그 함수
const log = (message) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  console.log(`[${now}] ${message}`);
};

// ==================== 메모리 캐시 (서버 실행 중 유지) ====================
let memoryCache = {
  ipSet: null,       // Set 객체
  phoneSet: null,    // Set 객체
  lastUpdate: null,
  totalCount: 0,
  isLoaded: false    // 로드 완료 여부
};

// ==================== Lock & 빈도 제한 ====================
let isLoading = false;           // 로딩 중 Lock
let loadPromise = null;          // 로딩 Promise (동시 요청 대기용)
let isInitializing = false;      // 초기화 중 Lock
let initPromise = null;          // 초기화 Promise (동시 요청 대기용)
let lastRecentUpdate = 0;        // 마지막 updateCacheWithRecent 실행 시간
const UPDATE_INTERVAL = 10000;   // 업데이트 간격 (10초)

/**
 * 캐시 디렉토리 생성
 */
const ensureCacheDir = async () => {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  } catch (error) {
    // 디렉토리가 이미 존재하면 무시
  }
};

/**
 * JSON 파일에 캐시 저장 (메모리 -> 파일)
 */
const saveCacheToFile = async () => {
  try {
    await ensureCacheDir();
    const cache = {
      ipSet: [...memoryCache.ipSet],
      phoneSet: [...memoryCache.phoneSet],
      lastUpdate: new Date().toISOString(),
      totalCount: memoryCache.ipSet.size + memoryCache.phoneSet.size
    };
    await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2));
    log(`캐시 저장 완료 - IP: ${memoryCache.ipSet.size}개, Phone: ${memoryCache.phoneSet.size}개`);
  } catch (error) {
    log(`캐시 저장 오류: ${error}`);
  }
};

/**
 * 메모리 캐시 로드 (파일 -> 메모리, 서버 시작 시 1번만)
 * Lock을 사용하여 동시 요청 시 중복 로딩 방지
 */
const loadCacheToMemory = async () => {
  // 이미 로드됐으면 스킵
  if (memoryCache.isLoaded) {
    return;
  }

  // 다른 요청이 로딩 중이면 해당 Promise 대기
  if (isLoading && loadPromise) {
    log('다른 요청이 캐시 로딩 중 - 대기');
    return loadPromise;
  }

  // Lock 설정
  isLoading = true;

  loadPromise = (async () => {
    try {
      const data = await fs.readFile(CACHE_FILE, 'utf-8');
      const cache = JSON.parse(data);

      // 배열을 Set으로 변환하여 메모리에 저장 (1번만 실행)
      memoryCache.ipSet = new Set(cache.ipSet);
      memoryCache.phoneSet = new Set(cache.phoneSet);
      memoryCache.lastUpdate = cache.lastUpdate;
      memoryCache.totalCount = cache.totalCount;
      memoryCache.isLoaded = true;

      log(`메모리 캐시 로드 완료 - IP: ${memoryCache.ipSet.size}개, Phone: ${memoryCache.phoneSet.size}개`);
    } catch (error) {
      log('캐시 파일이 없거나 읽기 실패, 빈 캐시로 초기화합니다.');
      memoryCache.ipSet = new Set();
      memoryCache.phoneSet = new Set();
      memoryCache.lastUpdate = null;
      memoryCache.totalCount = 0;
      memoryCache.isLoaded = true;
    } finally {
      // Lock 해제
      isLoading = false;
      loadPromise = null;
    }
  })();

  return loadPromise;
};

/**
 * 전체 캐시 초기화 (처음 1회 또는 수동 갱신)
 * 모든 IP/전화번호를 저장 (중복 여부 관계없이)
 * Lock을 사용하여 동시 요청 시 중복 초기화 방지
 */
const initializeCache = async () => {
  // 다른 요청이 초기화 중이면 해당 Promise 대기
  if (isInitializing && initPromise) {
    log('다른 요청이 캐시 초기화 중 - 대기');
    return initPromise;
  }

  // Lock 설정
  isInitializing = true;

  initPromise = (async () => {
    log('전체 캐시 초기화 시작...');

    try {
      // 전체 DB에서 IP/전화번호 조회
      const allCustomers = await prisma.customer_db.findMany({
        where: {
          data_status: { in: [0, 1, 3] }
        },
        select: {
          ip: true,
          phone: true,
        },
      });

      // 메모리 캐시에 Set으로 저장
      memoryCache.ipSet = new Set();
      memoryCache.phoneSet = new Set();

      allCustomers.forEach(customer => {
        if (customer.ip) {
          memoryCache.ipSet.add(customer.ip);
        }
        if (customer.phone) {
          memoryCache.phoneSet.add(customer.phone);
        }
      });

      memoryCache.lastUpdate = new Date().toISOString();
      memoryCache.totalCount = allCustomers.length;
      memoryCache.isLoaded = true;

      // JSON 파일에도 저장 (영속화)
      await saveCacheToFile();

      log(`전체 캐시 초기화 완료 - 전체: ${allCustomers.length}개, IP: ${memoryCache.ipSet.size}개, Phone: ${memoryCache.phoneSet.size}개`);

      return {
        ipSet: [...memoryCache.ipSet],
        phoneSet: [...memoryCache.phoneSet],
        lastUpdate: memoryCache.lastUpdate,
        totalCount: memoryCache.totalCount
      };
    } catch (error) {
      log(`캐시 초기화 오류: ${error}`);
      throw error;
    } finally {
      // Lock 해제
      isInitializing = false;
      initPromise = null;
    }
  })();

  return initPromise;
};

/**
 * 최근 데이터로 캐시 업데이트
 * 모든 신규 IP/전화번호를 추가 (중복 여부 관계없이)
 * 빈도 제한: 10초 간격으로만 실행
 */
const updateCacheWithRecent = async () => {
  // 빈도 제한 체크 (마지막 업데이트 후 10초 이내면 스킵)
  const now = Date.now();
  if (now - lastRecentUpdate < UPDATE_INTERVAL) {
    return;
  }
  lastRecentUpdate = now;

  try {
    // 최근 1000개만 DB에서 조회
    const recentCustomers = await prisma.customer_db.findMany({
      where: {
        data_status: { in: [0, 1, 3] }
      },
      select: {
        ip: true,
        phone: true
      },
      orderBy: { id: 'desc' },
      take: RECENT_LIMIT
    });

    // 신규 데이터 카운트
    let newIpCount = 0;
    let newPhoneCount = 0;

    // 최근 1000개에서 신규 IP/전화번호만 메모리 Set에 추가
    recentCustomers.forEach(customer => {
      // IP 추가 (기존에 없으면)
      if (customer.ip && !memoryCache.ipSet.has(customer.ip)) {
        memoryCache.ipSet.add(customer.ip);
        newIpCount++;
      }

      // 전화번호 추가 (기존에 없으면)
      if (customer.phone && !memoryCache.phoneSet.has(customer.phone)) {
        memoryCache.phoneSet.add(customer.phone);
        newPhoneCount++;
      }
    });

    // 신규 데이터가 있으면 JSON 파일에도 저장
    if (newIpCount > 0 || newPhoneCount > 0) {
      memoryCache.lastUpdate = new Date().toISOString();
      memoryCache.totalCount = memoryCache.ipSet.size + memoryCache.phoneSet.size;

      await saveCacheToFile();
      log(`캐시 업데이트 완료 - 신규 IP: ${newIpCount}개, 신규 Phone: ${newPhoneCount}개`);
    } else {
      log('신규 데이터 없음 - 캐시 업데이트 스킵');
    }
  } catch (error) {
    log(`캐시 업데이트 오류: ${error}`);
  }
};

/**
 * 중복 체크 (메모리 캐시 활용)
 */
const checkDuplicates = async (customers) => {
  if (customers.length === 0) return { ipSet: new Set(), phoneSet: new Set() };

  try {
    // 1. 메모리 캐시 로드 (서버 시작 후 첫 호출 시 1번만 실행)
    await loadCacheToMemory();

    // 2. 캐시가 비어있으면 전체 초기화
    if (memoryCache.ipSet.size === 0 && memoryCache.phoneSet.size === 0) {
      await initializeCache();
    }

    // 3. 최근 데이터로 캐시 업데이트 (메모리 Set에 추가)
    await updateCacheWithRecent();

    // 4. 현재 페이지 고객들의 IP/전화번호
    const ips = customers.map(c => c.ip).filter(Boolean);
    const phones = customers.map(c => c.phone).filter(Boolean);

    // 5. 현재 페이지에서 실제 중복 확인 (정확도를 위해 DB 조회)
    const [ipDuplicates, phoneDuplicates] = await Promise.all([
      ips.length > 0 ? prisma.customer_db.groupBy({
        by: ['ip'],
        where: {
          ip: { in: ips },
          data_status: { in: [0, 1, 3] }
        },
        _count: { ip: true },
        having: { ip: { _count: { gt: 1 } } }
      }) : [],
      phones.length > 0 ? prisma.customer_db.groupBy({
        by: ['phone'],
        where: {
          phone: { in: phones },
          data_status: { in: [0, 1, 3] }
        },
        _count: { phone: true },
        having: { phone: { _count: { gt: 1 } } }
      }) : []
    ]);

    return {
      ipSet: new Set(ipDuplicates.map(d => d.ip)),
      phoneSet: new Set(phoneDuplicates.map(d => d.phone))
    };

  } catch (error) {
    log(`중복 체크 오류: ${error}`);
    return { ipSet: new Set(), phoneSet: new Set() };
  }
};

/**
 * 캐시 강제 갱신 API용
 */
const forceRefreshCache = async () => {
  // 메모리 캐시 초기화 플래그 리셋
  memoryCache.isLoaded = false;
  return await initializeCache();
};

module.exports = {
  checkDuplicates,
  forceRefreshCache,
  initializeCache
};
