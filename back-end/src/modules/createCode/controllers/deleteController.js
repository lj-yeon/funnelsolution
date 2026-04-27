// modules/createCode/controllers/deleteController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const userInfo = userId ? ` [user:${userId}]` : '';
    console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// URL 코드 삭제
const deleteUrlCode = async (req, res) => {
    log('API 호출: DELETE /delete/:id', req.userId);
    try {
        // 1. 계산식: 요청 파라미터 처리
        const { id } = req.params;

        const numericId = Number(id);
        if (!Number.isInteger(numericId) || numericId <= 0) {
            return res.status(400).json({ success: false, data: null, msg: "유효하지 않은 id입니다." });
        }

        // 2. 호출: 기존 코드 확인
        const existingCode = await prisma.url_code_setting.findUnique({
            where: { id: numericId },
            select: { id: true, url_code: true }
        });

        if (!existingCode) {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "URL 코드가 존재하지 않습니다."
            });
        }

        // 3. 참조 데이터 확인 (외래키 제약 조건 체크)
        const referenceChecks = await Promise.all([
            // ad_spending 테이블 체크 (onDelete: NoAction)
            prisma.ad_spending.count({
                where: { url_code_setting_id: numericId }
            }),
            // customer_db 테이블에서 url_code로 참조 체크 (onDelete: NoAction)
            prisma.customer_db.count({
                where: { url_code: existingCode.url_code }
            })
        ]);

        const [adSpendingCount, customerDbUrlCodeCount] = referenceChecks;

        // 참조 데이터가 있는 경우 삭제 차단 및 상세 정보 제공
        if (adSpendingCount > 0 || customerDbUrlCodeCount > 0) {
            const errorDetails = [];
            if (adSpendingCount > 0) {
                errorDetails.push(`광고비 데이터 ${adSpendingCount}건`);
            }
            if (customerDbUrlCodeCount > 0) {
                errorDetails.push(`고객 DB 데이터 ${customerDbUrlCodeCount}건`);
            }

            return res.status(400).json({
                success: false,
                data: null,
                msg: `삭제할 수 없습니다. 연결된 데이터가 존재합니다: ${errorDetails.join(', ')}`
            });
        }

        // 4. 연관된 daily_call_count 데이터 먼저 삭제
        await prisma.daily_call_count.deleteMany({
            where: { url_code_setting_id: numericId }
        });

        // 5. 실제 삭제 수행 (참조 데이터가 없는 경우에만)
        const finalDeletedCode = await prisma.url_code_setting.delete({
            where: { id: numericId }
        });

        // 3. 계산식: 응답 반환
        return res.status(200).json({
            success: true,
            data: {
                deletedId: finalDeletedCode.id,
                deletedUrlCode: finalDeletedCode.url_code
            },
            msg: "URL 코드가 성공적으로 삭제되었습니다."
        });
    } catch (error) {
        console.error("URL 코드 삭제 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "URL 코드 삭제 중 오류가 발생했습니다."
        });
    }
};

// 전화 클릭 통계 삭제 (daily_call_count + incall_click_logs)
const deleteCallStats = async (req, res) => {
    log('API 호출: DELETE /call-stats/:id', req.userId);
    try {
        const { id } = req.params;

        const numericId = Number(id);
        if (!Number.isInteger(numericId) || numericId <= 0) {
            return res.status(400).json({ success: false, data: null, msg: "유효하지 않은 id입니다." });
        }

        // url_code_setting 존재 확인
        const existingCode = await prisma.url_code_setting.findUnique({
            where: { id: numericId },
            select: { id: true, ad_title: true }
        });

        if (!existingCode) {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "URL 코드가 존재하지 않습니다."
            });
        }

        // daily_call_count + incall_click_logs 함께 삭제
        const [deletedCallCounts, deletedClickLogs] = await Promise.all([
            prisma.daily_call_count.deleteMany({
                where: { url_code_setting_id: numericId }
            }),
            prisma.$executeRaw`DELETE FROM incall_click_logs WHERE url_code_setting_id = ${numericId}`
        ]);

        return res.status(200).json({
            success: true,
            data: {
                deletedDailyCount: deletedCallCounts.count,
                deletedHourlyCount: Number(deletedClickLogs),
                urlCodeSettingId: numericId
            },
            msg: `전화 클릭 통계가 삭제되었습니다. (일별: ${deletedCallCounts.count}건, 시간별: ${deletedClickLogs}건)`
        });
    } catch (error) {
        console.error("전화 클릭 통계 삭제 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "전화 클릭 통계 삭제 중 오류가 발생했습니다."
        });
    }
};

module.exports = {
    deleteUrlCode,
    deleteCallStats
};