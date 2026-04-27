const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// === User Management Functions ===
const getActiveUsers = async () => {
  try {
    const users = await prisma.user.findMany({
      where: {
        is_active: true, // 1 대신 true 사용
        role: {
          in: [3, 4], // role이 3 또는 4인 사용자만
        },
      },
      select: {
        user_id: true,
        name: true,
        is_active: true,
      },
    });
    return users;
  } catch (error) {
    throw error;
  }
};

const getHospitalNameIdByUserId = async (userId) => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        user_id: userId,
        is_active: true,
      },
      select: {
        hospital_name_id: true,
        hospital_name_ids: true,
        role: true
      },
    });

    if (!user) return null;

    // Role 6: 복수 병원 (hospital_name_ids 배열 반환)
    // Role 5, 7: 단일 병원 (hospital_name_id 반환)
    if (user.role === 6) {
      return user.hospital_name_ids || [];
    }

    return user.hospital_name_id;
  } catch (error) {
    console.error("hospital_name_id 조회 중 오류:", error);
    throw new Error("hospital_name_id 조회 중 오류가 발생했습니다.");
  }
};

// === User Controller Functions ===
const getActiveUsersController = async (req, res) => {
  log('API 호출: GET /tm/search/users', req.userId);
  try {
    const users = await getActiveUsers();
    res.status(200).json(users);
  } catch (error) {
    console.error("담당자 데이터 불러오기 실패:", error);
    res
      .status(500)
      .json({ error: "담당자 데이터를 불러오는 데 실패했습니다." });
  }
};

module.exports = {
  getActiveUsers,
  getHospitalNameIdByUserId,
  getActiveUsersController,
};