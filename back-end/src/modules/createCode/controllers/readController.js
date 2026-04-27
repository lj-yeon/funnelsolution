// modules/createCode/controllers/readController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const userInfo = userId ? ` [user:${userId}]` : '';
    console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// YYYY-MM-DD 형식만 허용하는 KST 날짜 변환 헬퍼.
// 클라이언트가 시간을 포함한 문자열을 보내거나 형식이 잘못된 경우
// Invalid Date 가 Prisma 쿼리에 전달되는 것을 차단한다.
// V8의 자동 날짜 보정(예: 2023-13-45 → 유효한 날짜) 방지를 위해
// 월(01-12), 일(01-31) 범위를 정규식으로 먼저 검증한다.
const toKstDate = (dateStr, boundary) => {
    if (!dateStr) return null;
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const [, y, m, d] = match;
    const month = parseInt(m, 10);
    const day = parseInt(d, 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    // UTC 기준으로 날짜를 먼저 생성해서 역검증 (V8 자동 날짜 보정 방지)
    const utcDate = new Date(`${y}-${m}-${d}T00:00:00Z`);
    if (isNaN(utcDate.getTime())) return null;
    if (utcDate.getUTCMonth() + 1 !== month || utcDate.getUTCDate() !== day) return null;
    // 유효한 경우 KST 오프셋 적용
    const isEndOfDay = boundary !== 'start';
    const time = isEndOfDay ? "23:59:59.999" : "00:00:00.000";
    const candidate = new Date(`${y}-${m}-${d}T${time}+09:00`);
    if (isNaN(candidate.getTime())) return null;
    return candidate;
};

// URL 코드 목록 조회
const getCodesList = async (req, res) => {
    try {
        // 1. 계산식: 요청 파라미터 처리
        const {
            page = 1,
            limit = 10,
            search_title = "",
            search_hospital_name_id = "",
            search_advertising_company_id = "",
            search_event_name_id = "",
            search_region = "",
            search_content_type = "",
            search_marketer = "",
            search_creator = "",
            search_domain = "",
            search_created_at_from = "",
            search_created_at_to = "",
        } = req.query;

        // Bug fix #1: page/limit NaN guard — parseInt("abc") === NaN causes skip:NaN
        // which Prisma rejects at runtime. Fall back to safe defaults.
        const pageInt = Math.max(1, parseInt(page, 10) || 1);
        const limitInt = Math.max(1, parseInt(limit, 10) || 10);

        // Bug fix #2: hospital_name_id empty-string guard.
        // parseInt("", 10) === NaN → { hospital_name_id: NaN } would throw.
        // Only apply the filter when the result is a valid positive integer.
        const hospitalIdInt = parseInt(search_hospital_name_id, 10);
        const advertisingCompanyIdInt = parseInt(search_advertising_company_id, 10);

        // 2. 호출: 데이터베이스 조회 (최적화된 단일 쿼리)
        const whereClause = {
            AND: [
                // search_title: typeof guard is redundant (req.query is always string)
                // but kept for safety alongside the truthy check.
                search_title
                    ? { ad_title: { contains: search_title } }
                    : {},
                // Bug fix #2 applied: only filter when parsed ID is a valid integer
                !isNaN(hospitalIdInt) && search_hospital_name_id !== ""
                    ? { hospital_name_id: hospitalIdInt }
                    : {},
                !isNaN(advertisingCompanyIdInt) && search_advertising_company_id !== ""
                    ? { advertising_company_id: advertisingCompanyIdInt }
                    : {},
                search_region
                    ? { region: { contains: search_region } }
                    : {},
                search_content_type
                    ? { content_type: { contains: search_content_type } }
                    : {},
                search_marketer
                    ? { marketer: { contains: search_marketer } }
                    : {},
                search_creator
                    ? { creator: { contains: search_creator } }
                    : {},
                search_domain
                    ? { domain: { contains: search_domain } }
                    : {},
                search_event_name_id
                    ? { event_name_id: { contains: search_event_name_id } }
                    : {},
                // KST 날짜 범위 필터.
                // toKstDate() 가 YYYY-MM-DD 형식만 허용하므로, 시간 포함 문자열이나
                // 잘못된 형식은 null 로 변환되어 Invalid Date 가 Prisma 에 전달되지 않는다.
                (() => {
                    const gteDate = toKstDate(search_created_at_from, 'start');
                    const lteDate = toKstDate(search_created_at_to, 'end');
                    if (!gteDate && !lteDate) return {};
                    return {
                        created_at: {
                            ...(gteDate ? { gte: gteDate } : {}),
                            ...(lteDate ? { lte: lteDate } : {}),
                        },
                    };
                })(),
            ],
        };

        const [totalItems, codes] = await Promise.all([
            prisma.url_code_setting.count({ where: whereClause }),
            prisma.url_code_setting.findMany({
                skip: (pageInt - 1) * limitInt,
                take: limitInt,
                where: whereClause,
                select: {
                    id: true,
                    user_id: true,
                    url_code: true,
                    db_request_count: true,
                    db_click_count: true,
                    created_at: true,
                    updated_at: true,
                    ad_title: true,
                    ad_number: true,
                    event_name_id: true,
                    hospital_name_id: true,
                    advertising_company_id: true,
                    // Bug fix #4 (root cause): these 7 fields were absent from schema.prisma
                    // so the generated Prisma client threw "Unknown field" at runtime.
                    // schema.prisma has been updated and `prisma generate` re-run.
                    region: true,
                    content_type: true,
                    marketer: true,
                    creator: true,
                    domain: true,
                    notes: true,
                    source_link: true,
                },
                orderBy: { created_at: "desc" },
            })
        ]);

        // 3. 계산식: 관련 데이터 조회 및 데이터 가공
        const totalPages = Math.ceil(totalItems / limitInt);
        const codesWithDetails = await enrichCodesWithRelatedData(codes);

        return res.status(200).json({
            success: true,
            data: {
                codesWithDetails,
                totalPages,
                currentPage: pageInt,
            },
            msg: "코드 목록을 성공적으로 조회했습니다."
        });
    } catch (error) {
        console.error("코드 목록 조회 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "코드 목록 조회 중 오류가 발생했습니다."
        });
    }
};

// URL 코드 데이터 조회 (접속 처리용)
const getUrlCodeData = async (req, res) => {
    try {
        // 1. 계산식: 요청 파라미터 처리
        const { urlCode } = req.params;

        // 2. 호출: 코드 유효성 확인
        const codeData = await prisma.url_code_setting.findUnique({
            where: { url_code: urlCode },
            select: {
                url_code: true,
                ad_number: true,
            },
        });

        if (!codeData) {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "코드를 찾을 수 없습니다."
            });
        }

        // 3. 계산식: 응답 데이터 반환
        return res.status(200).json({
            success: true,
            data: codeData,
            msg: "코드 데이터를 성공적으로 조회했습니다."
        });
    } catch (error) {
        console.error("URL 코드 조회 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "코드 조회 중 오류가 발생했습니다."
        });
    }
};

// 관련 데이터로 코드 정보 보강하는 헬퍼 함수
async function enrichCodesWithRelatedData(codes) {
    // 모든 고유한 ID들을 수집
    const hospitalIds = [...new Set(codes.map(code => code.hospital_name_id).filter(Boolean))];
    const companyIds = [...new Set(codes.map(code => code.advertising_company_id).filter(Boolean))];
    const eventIds = [...new Set(
        codes.flatMap(code =>
            code.event_name_id ? code.event_name_id.split(",").map(Number).filter(n => !isNaN(n) && n > 0) : []
        )
    )];

    // 한 번에 모든 관련 데이터 조회
    const [hospitals, companies, events] = await Promise.all([
        hospitalIds.length > 0 ? prisma.hospital_name.findMany({
            where: { id: { in: hospitalIds } },
            select: { id: true, name: true }
        }) : [],
        companyIds.length > 0 ? prisma.advertising_company.findMany({
            where: { id: { in: companyIds } },
            select: { id: true, name: true }
        }) : [],
        eventIds.length > 0 ? prisma.event_name.findMany({
            where: { id: { in: eventIds } },
            select: { id: true, name: true }
        }) : []
    ]);

    // 빠른 조회를 위한 Map 생성
    const hospitalMap = new Map(hospitals.map(h => [h.id, h.name]));
    const companyMap = new Map(companies.map(c => [c.id, c.name]));
    const eventMap = new Map(events.map(e => [e.id, e.name]));

    // 각 코드에 관련 데이터 추가
    return codes.map(code => ({
        ...code,
        hospital_name: hospitalMap.get(code.hospital_name_id) || null,
        advertising_company_name: companyMap.get(code.advertising_company_id) || null,
        event_names: code.event_name_id
            ? code.event_name_id.split(",").map(Number)
                .filter(n => !isNaN(n) && n > 0)
                .map(id => eventMap.get(id))
                .filter(Boolean)
            : []
    }));
}

const getRecentCodes = async (req, res) => {
  try {
    const userId = req.user?.user_id;
    const codes = await prisma.url_code_setting.findMany({
      where: { user_id: userId },
      orderBy: { created_at: "desc" },
      take: 5,
      select: {
        id: true,
        ad_title: true,
        ad_number: true,
        url_code: true,
        source_link: true,
        created_at: true,
        hospital_name_id: true,
        advertising_company_id: true,
        event_name_id: true,
        marketer: true,
        creator: true,
        domain: true,
        region: true,
        content_type: true,
        notes: true,
      },
    });
    res.json({ success: true, data: codes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
    getCodesList,
    getUrlCodeData,
    getRecentCodes
};
