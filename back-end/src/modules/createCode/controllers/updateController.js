// modules/createCode/controllers/updateController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const userInfo = userId ? ` [user:${userId}]` : '';
    console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// url_code는 생성 후 변경 불가 필드
const IMMUTABLE_FIELDS = ['url_code', 'user_id', 'id', 'created_at', 'updated_at', 'db_request_count', 'db_click_count', 'endpage_mount_count'];

// URL 코드 수정
const updateUrlCode = async (req, res) => {
    log('API 호출: PUT /update/:id', req.userId);
    try {
        // 1. 계산식: 요청 데이터 처리 및 검증
        const { id } = req.params;
        const updatedFields = req.body;

        if (!id || Object.keys(updatedFields).length === 0) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "수정할 데이터가 없습니다."
            });
        }

        // id가 유효한 정수인지 확인 (NaN 이면 Prisma P2023 또는 예기치 않은 동작 발생)
        const numericId = Number(id);
        if (!Number.isInteger(numericId) || numericId <= 0) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "유효하지 않은 ID입니다."
            });
        }

        // 불변 필드 변경 시도 차단
        const attemptedImmutable = IMMUTABLE_FIELDS.filter((f) =>
            Object.prototype.hasOwnProperty.call(updatedFields, f)
        );
        if (attemptedImmutable.length > 0) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: `수정할 수 없는 필드가 포함되어 있습니다: ${attemptedImmutable.join(', ')}`
            });
        }

        // 데이터 전처리
        const processedData = processUpdateData(updatedFields);

        // processUpdateData 후 업데이트할 필드가 없으면 조기 반환
        if (Object.keys(processedData).length === 0) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "수정할 데이터가 없습니다."
            });
        }

        // 2. 호출: 존재 확인 후 업데이트 수행
        // Promise.all 구조 제거 — 존재하지 않을 때 Prisma P2025를 직접 처리하여
        // TOCTOU 레이스 컨디션 없이 단일 DB 왕복으로 처리
        let finalUpdatedCode;
        try {
            finalUpdatedCode = await prisma.url_code_setting.update({
                where: { id: numericId },
                data: processedData,
            });
        } catch (dbError) {
            // P2025: 대상 레코드가 존재하지 않음
            if (dbError.code === 'P2025') {
                return res.status(404).json({
                    success: false,
                    data: null,
                    msg: "URL 코드가 존재하지 않습니다."
                });
            }
            throw dbError;
        }

        // 3. 계산식: 응답 반환
        return res.status(200).json({
            success: true,
            data: finalUpdatedCode,
            msg: "URL 코드가 성공적으로 업데이트되었습니다."
        });
    } catch (error) {
        console.error("URL 코드 업데이트 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "URL 코드 업데이트 중 오류가 발생했습니다."
        });
    }
};

// 헬퍼 함수: 업데이트 데이터 전처리
function processUpdateData(updatedFields) {
    const processedData = {};

    // hospital_name_id: 명시적으로 전송된 경우만 처리
    // null 전송 시 null, 숫자/문자열 전송 시 Number 변환
    // Number(raw) || null 대신 isNaN 체크: '0'은 유효하지 않은 FK지만 Number('abc') || null이
    // NaN을 조용히 null로 처리하는 것을 방지하기 위해 명시적으로 검증
    if (Object.prototype.hasOwnProperty.call(updatedFields, 'hospital_name_id')) {
        const raw = updatedFields.hospital_name_id;
        if (raw === null || raw === undefined || raw === '') {
            processedData.hospital_name_id = null;
        } else {
            const converted = Number(raw);
            processedData.hospital_name_id = (!isNaN(converted) && converted > 0) ? converted : null;
        }
    }

    // advertising_company_id: 동일 패턴
    if (Object.prototype.hasOwnProperty.call(updatedFields, 'advertising_company_id')) {
        const raw = updatedFields.advertising_company_id;
        if (raw === null || raw === undefined || raw === '') {
            processedData.advertising_company_id = null;
        } else {
            const converted = Number(raw);
            processedData.advertising_company_id = (!isNaN(converted) && converted > 0) ? converted : null;
        }
    }

    // event_name_id 처리 (0 제거)
    if (Object.prototype.hasOwnProperty.call(updatedFields, 'event_name_id')) {
        const raw = updatedFields.event_name_id;
        if (raw === null || raw === undefined || raw === '') {
            processedData.event_name_id = null;
        } else if (Array.isArray(raw)) {
            processedData.event_name_id = raw
                .filter((id) => {
                    const n = Number(id);
                    return !isNaN(n) && Number.isInteger(n) && n > 0;
                })
                .map(String)
                .join(",") || null;
        } else if (typeof raw === 'string') {
            processedData.event_name_id = raw
                .split(",")
                .filter((seg) => {
                    const n = Number(seg.trim());
                    return !isNaN(n) && Number.isInteger(n) && n > 0;
                })
                .map((seg) => String(Number(seg.trim())))
                .join(",") || null;
        } else {
            processedData.event_name_id = null;
        }
    }

    // 나머지 일반 문자열 필드 (신규 7개 + 기존 ad_title, ad_number)
    // hasOwnProperty로 명시적 전송 여부를 확인하여 부분 업데이트 보장
    // null 또는 빈 문자열("") 전송 시 null 저장, 값 전송 시 그대로 저장
    const stringFields = [
        'ad_title', 'ad_number',
        'region', 'content_type', 'marketer', 'creator', 'domain', 'notes', 'source_link'
    ];
    stringFields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(updatedFields, field)) {
            const raw = updatedFields[field];
            processedData[field] = (raw === null || raw === undefined || raw === '')
                ? null
                : raw;
        }
    });

    return processedData;
}

module.exports = {
    updateUrlCode
};
