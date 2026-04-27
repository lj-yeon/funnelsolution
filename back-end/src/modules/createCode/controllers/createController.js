// modules/createCode/controllers/createController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const userInfo = userId ? ` [user:${userId}]` : '';
    console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// 새 URL 코드 생성
const createUrlCode = async (req, res) => {
    log('API 호출: POST /new', req.userId);
    try {
        // 1. 계산식: 요청 데이터 처리 및 검증
        const {
            ad_title,
            ad_number,
            hospital_name_id,
            event_name_id,
            advertising_company_id,
            url_code,
            region,
            content_type,
            marketer,
            creator,
            domain,
            notes,
            source_link,
        } = req.body;

        const user_id = req.userId; // authMiddleware에서 설정된 userId 사용

        // [BUG FIX 2] 기존 필수 필드(hospital_name_id, ad_number, event_name_id, advertising_company_id)와
        // 신규 필수 필드(marketer, domain) 모두 검증. 빈 문자열도 거부.
        const isMissing = (val) =>
            val === undefined || val === null || val === '' ||
            (Array.isArray(val) && val.length === 0);
        if (
            isMissing(url_code) ||
            isMissing(ad_title) ||
            isMissing(ad_number) ||
            isMissing(hospital_name_id) ||
            isMissing(event_name_id) ||
            isMissing(advertising_company_id) ||
            isMissing(marketer) ||
            isMissing(domain)
        ) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "필수 항목이 누락되었습니다."
            });
        }

        // user_id 검증
        if (!user_id) {
            console.error("user_id가 누락되었습니다. req.userId:", req.userId);
            return res.status(401).json({
                success: false,
                data: null,
                msg: "인증 정보가 유효하지 않습니다. 다시 로그인해주세요."
            });
        }

        // 데이터 변환 및 정제
        // processCreateData()의 유효성 검증 에러는 400으로 반환
        let processedData;
        try {
            processedData = processCreateData({
                ad_title,
                ad_number,
                hospital_name_id,
                event_name_id,
                advertising_company_id,
                url_code,
                user_id,
                region,
                content_type,
                marketer,
                creator,
                domain,
                notes,
                source_link,
            });
        } catch (validationError) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: validationError.message || "입력 데이터가 유효하지 않습니다."
            });
        }

        // 2. 호출: 코드 중복 검사
        // [BUG FIX 4] Promise.all의 두 번째 슬롯이 더미(Promise.resolve())였음.
        // 중복 검사만 수행하도록 단순화.
        const isUnique = await checkCodeUniqueness(url_code);

        if (!isUnique) {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 코드입니다."
            });
        }

        // 실제 코드 생성
        const createdCode = await prisma.$transaction(async (tx) => {
            const recentCodes = await tx.url_code_setting.findMany({
                where: { hospital_name_id: processedData.hospital_name_id },
                select: { ad_title: true },
                orderBy: { created_at: 'desc' },
                take: 10,
            });

            const numbers = recentCodes
                .map(c => {
                    if (!c.ad_title) return null;
                    const m = [...c.ad_title.matchAll(/\((\d+)\)/g)];
                    return m.length > 0 ? parseInt(m[m.length - 1][1], 10) : null;
                })
                .filter(n => n !== null && !isNaN(n));

            const nextNum = numbers.length > 0 ? Math.max(...numbers) + 1 : 1;

            const cleanTitle = processedData.ad_title.replace(/\(\d+\)\s*$/, "").trimEnd();
            const finalTitle = `${cleanTitle}(${nextNum})`;

            return tx.url_code_setting.create({
                data: { ...processedData, ad_title: finalTitle },
            });
        }, { isolationLevel: 'Serializable' });

        // 3. 계산식: 응답 데이터 반환
        return res.status(201).json({
            success: true,
            data: createdCode,
            msg: "URL 코드가 성공적으로 생성되었습니다."
        });
    } catch (error) {
        // P2002: unique constraint 위반 — checkCodeUniqueness 통과 후 TOCTOU 레이스 등
        // 수정 이유: 레이스 컨디션 또는 다른 unique 필드 위반 시 500이 아닌 409를 반환하여
        //           클라이언트가 "이미 존재하는 코드"와 "서버 내부 오류"를 구분할 수 있도록 함
        if (error.code === "P2034") {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "동시 요청 충돌이 발생했습니다. 다시 시도해주세요."
            });
        }
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 코드입니다."
            });
        }
        console.error("URL 코드 생성 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "URL 코드 생성 중 오류가 발생했습니다."
        });
    }
};

// 전화 클릭 일별 기록 + 시간별 로그 기록
const incrementRequestCount = async (req, res) => {
    log('API 호출: POST /request-count/:id', req.userId);
    const { id } = req.params;
    const settingId = Number(id);

    if (!settingId || isNaN(settingId) || settingId <= 0) {
        return res.sendStatus(400);
    }

    // 한국 시간 (UTC+9) 기준으로 오늘 날짜 계산
    const now = new Date();
    const koreaTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
    const today = new Date(Date.UTC(
        koreaTime.getUTCFullYear(),
        koreaTime.getUTCMonth(),
        koreaTime.getUTCDate(),
        0, 0, 0, 0
    ));

    try {
        // 병렬 처리: 일별 집계 + 시간별 로그 동시 기록
        await Promise.all([
            // 기존: 일별 집계 (유지)
            prisma.daily_call_count.upsert({
                where: {
                    url_code_setting_id_click_date: {
                        url_code_setting_id: settingId,
                        click_date: today
                    }
                },
                update: { click_count: { increment: 1 } },
                create: {
                    url_code_setting_id: settingId,
                    click_date: today,
                    click_count: 1
                }
            }),
            // 새로 추가: 시간별 로그 기록 (Raw SQL)
            prisma.$executeRaw`
                INSERT INTO incall_click_logs (url_code_setting_id)
                VALUES (${settingId})
            `
        ]);
        res.sendStatus(200);
    } catch (error) {
        console.error("전화 클릭 기록 오류:", error);
        res.sendStatus(500);
    }
};

// 클릭 기록 생성 (접속 처리용)
const createClickRecord = async (req, res) => {
    log('API 호출: POST /:urlCode', req.userId);
    try {
        // 1. 계산식: 요청 데이터 처리
        const { urlCode } = req.params;
        const clientIp = req.headers["x-forwarded-for"] || req.ip;

        // 2. 호출: 클릭 카운트 증가 및 기록 생성
        const [updatedCode, clickRecord] = await Promise.all([
            prisma.url_code_setting.update({
                where: { url_code: urlCode },
                data: {
                    db_click_count: { increment: 1 }
                }
            }),
            createClickRecordInDB(urlCode, clientIp)
        ]);

        // 3. 계산식: 응답 반환
        return res.status(200).json({
            success: true,
            data: {
                clickCount: updatedCode.db_click_count,
                recordCreated: !!clickRecord
            },
            msg: "클릭이 성공적으로 기록되었습니다."
        });
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ success: false, data: null, msg: "존재하지 않는 URL 코드입니다." });
        }
        console.error("클릭 기록 생성 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "클릭 기록 생성 중 오류가 발생했습니다."
        });
    }
};

// 헬퍼 함수들
async function checkCodeUniqueness(url_code) {
    const existingCode = await prisma.url_code_setting.findUnique({
        where: { url_code },
        select: { id: true }
    });
    return !existingCode;
}

async function createClickRecordInDB(urlCode, ip) {
    try {
        return await prisma.click.create({
            data: {
                url_code: urlCode,
                ip: ip,
            },
        });
    } catch (error) {
        if (error.code === "P2002") {
            return null;
        } else {
            throw error;
        }
    }
}

function processCreateData(data) {
    const {
        ad_title,
        ad_number,
        hospital_name_id,
        event_name_id,
        advertising_company_id,
        url_code,
        user_id,
        region,
        content_type,
        marketer,
        creator,
        domain,
        notes,
        source_link,
    } = data;

    // ID 필드 숫자 변환
    // Number(val) || null 패턴은 비숫자 문자열(예: "abc")을 조용히 null로 변환하여
    // 필수 FK 필드임에도 null이 DB에 저장되는 데이터 무결성 버그가 있음.
    // updateController와 동일하게 isNaN + 양수 검사로 명시적 유효성 검증 적용.
    const _hospitalNum = Number(hospital_name_id);
    if (isNaN(_hospitalNum) || _hospitalNum <= 0) {
        throw new Error("유효하지 않은 hospital_name_id입니다.");
    }
    const hospitalId = _hospitalNum;

    const _companyNum = Number(advertising_company_id);
    if (isNaN(_companyNum) || _companyNum <= 0) {
        throw new Error("유효하지 않은 advertising_company_id입니다.");
    }
    const companyId = _companyNum;

    const userId = Number(user_id);

    // user_id가 유효한 숫자인지 확인
    if (!userId || isNaN(userId)) {
        throw new Error("유효하지 않은 user_id입니다.");
    }

    // 이벤트 ID 배열을 콤마 구분 문자열로 변환
    // 수정 이유:
    //   (1) 배열 처리: String(id).trim() !== "0" 추가 — 숫자 0과 문자열 "0" 모두 제거
    //   (2) join() 결과가 빈 문자열("")일 경우 || null 처리 — DB에 "" 대신 null 저장
    //   (3) string 처리: 빈 토큰(trim() === "") 필터 추가 — updateController와 동일하게 맞춤
    let eventNameIdString = null;
    if (Array.isArray(event_name_id)) {
        eventNameIdString = event_name_id
            .map(String)
            .filter((id) => id.trim() !== "0" && id.trim() !== "")
            .join(",") || null;
    } else if (typeof event_name_id === "string") {
        eventNameIdString = event_name_id
            .split(",")
            .filter((id) => id.trim() !== "0" && id.trim() !== "")
            .join(",") || null;
    }
    if (eventNameIdString === null) {
        throw new Error("유효한 event_name_id가 없습니다.");
    }

    // [BUG FIX 5] marketer, domain은 필수 필드이므로 || null 대신 직접 할당.
    // 선택 필드(region, content_type, creator, notes, source_link)만 || null 유지.
    return {
        ad_title,
        ad_number,
        hospital_name_id: hospitalId,
        event_name_id: eventNameIdString,
        advertising_company_id: companyId,
        url_code,
        user_id: userId,
        region: region || null,
        content_type: content_type || null,
        marketer,
        creator: creator || null,
        domain,
        notes: notes || null,
        source_link: source_link || null,
    };
}

module.exports = {
    createUrlCode,
    createClickRecord,
    incrementRequestCount
};
