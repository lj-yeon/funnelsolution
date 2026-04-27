// modules/createCode/controllers/optionController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const userInfo = userId ? ` [user:${userId}]` : '';
    console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// id 파라미터가 유효한 양의 정수인지 검증
const parseId = (id) => {
    const parsed = Number(id);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }
    return parsed;
};

// code_option 목록 조회 (type 필터)
const getOptions = async (req, res) => {
    log('API 호출: GET /options', req.userId);
    try {
        const { type } = req.query;

        // 공백만 있는 type은 유효하지 않은 것으로 처리
        const trimmedType = type ? type.trim() : null;
        const whereClause = trimmedType ? { type: trimmedType } : {};

        const options = await prisma.code_option.findMany({
            where: whereClause,
            orderBy: { id: 'asc' },
            // NOTE: 레코드 수가 많아질 경우 take 옵션으로 페이지네이션 추가를 권장합니다.
        });

        return res.status(200).json({
            success: true,
            data: { items: options },
            msg: "옵션 목록을 성공적으로 조회했습니다.",
        });
    } catch (error) {
        console.error("옵션 목록 조회 오류:", error);
        return res.status(500).json({
            success: false,
            data: null,
            msg: "옵션 목록 조회 중 오류가 발생했습니다.",
        });
    }
};

// code_option 생성
const createOption = async (req, res) => {
    log('API 호출: POST /options', req.userId);
    try {
        const { type, name } = req.body;

        // 공백만 있는 값도 유효하지 않은 것으로 처리
        const trimmedType = type ? String(type).trim() : '';
        const trimmedName = name ? String(name).trim() : '';

        if (!trimmedType || !trimmedName) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "type과 name은 필수 항목입니다.",
            });
        }

        const existing = await prisma.code_option.findFirst({
            where: { type: trimmedType, name: trimmedName },
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 항목입니다.",
            });
        }

        const newOption = await prisma.code_option.create({
            data: { type: trimmedType, name: trimmedName },
        });

        return res.status(201).json({
            success: true,
            data: newOption,
            msg: "옵션이 성공적으로 생성되었습니다.",
        });
    } catch (error) {
        console.error("옵션 생성 오류:", error);
        // findFirst → create 사이의 동시성 경쟁으로 유니크 제약 위반이 발생할 수 있음
        if (error.code === 'P2002') {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 항목입니다.",
            });
        }
        return res.status(500).json({
            success: false,
            data: null,
            msg: "옵션 생성 중 오류가 발생했습니다.",
        });
    }
};

// code_option 수정
const updateOption = async (req, res) => {
    log('API 호출: PUT /options/:id', req.userId);
    try {
        const { id } = req.params;
        const { name } = req.body;

        // id 유효성 검증
        const parsedId = parseId(id);
        if (parsedId === null) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "유효하지 않은 id입니다.",
            });
        }

        // 공백만 있는 name도 유효하지 않은 것으로 처리
        const trimmedName = name ? String(name).trim() : '';

        if (!trimmedName) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "name은 필수 항목입니다.",
            });
        }

        // 중복 검사에 필요한 type 필드만 조회
        const existingOption = await prisma.code_option.findUnique({
            where: { id: parsedId },
            select: { type: true },
        });

        if (!existingOption) {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "옵션을 찾을 수 없습니다.",
            });
        }

        const duplicate = await prisma.code_option.findFirst({
            where: {
                type: existingOption.type,
                name: trimmedName,
                NOT: { id: parsedId },
            },
        });

        if (duplicate) {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 항목입니다.",
            });
        }

        const updatedOption = await prisma.code_option.update({
            where: { id: parsedId },
            data: { name: trimmedName },
        });

        return res.status(200).json({
            success: true,
            data: updatedOption,
            msg: "옵션이 성공적으로 수정되었습니다.",
        });
    } catch (error) {
        console.error("옵션 수정 오류:", error);
        // P2025: 레코드 없음 (findUnique 이후 삭제된 경쟁 조건 포함)
        if (error.code === 'P2025') {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "옵션을 찾을 수 없습니다.",
            });
        }
        // findFirst → update 사이의 동시성 경쟁으로 유니크 제약 위반이 발생할 수 있음
        if (error.code === 'P2002') {
            return res.status(409).json({
                success: false,
                data: null,
                msg: "이미 존재하는 항목입니다.",
            });
        }
        return res.status(500).json({
            success: false,
            data: null,
            msg: "옵션 수정 중 오류가 발생했습니다.",
        });
    }
};

// code_option 삭제
const deleteOption = async (req, res) => {
    log('API 호출: DELETE /options/:id', req.userId);
    try {
        const { id } = req.params;

        // id 유효성 검증
        const parsedId = parseId(id);
        if (parsedId === null) {
            return res.status(400).json({
                success: false,
                data: null,
                msg: "유효하지 않은 id입니다.",
            });
        }

        // findUnique 사전 조회 제거: delete 자체가 P2025를 발생시키므로
        // 불필요한 DB 왕복 및 TOCTOU 경쟁 조건을 방지합니다.
        await prisma.code_option.delete({
            where: { id: parsedId },
        });

        return res.status(200).json({
            success: true,
            data: { deletedId: parsedId },
            msg: "옵션이 성공적으로 삭제되었습니다.",
        });
    } catch (error) {
        console.error("옵션 삭제 오류:", error);
        if (error.code === 'P2025') {
            return res.status(404).json({
                success: false,
                data: null,
                msg: "옵션을 찾을 수 없습니다.",
            });
        }
        return res.status(500).json({
            success: false,
            data: null,
            msg: "옵션 삭제 중 오류가 발생했습니다.",
        });
    }
};

module.exports = {
    getOptions,
    createOption,
    updateOption,
    deleteOption,
};
