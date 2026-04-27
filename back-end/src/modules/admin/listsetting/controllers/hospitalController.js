const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 병원 정보 조회 페이지 네이션과 모든 상태 가져오기
async function getHospitalsPage(req, res) {
  const { page = 1, limit = 10, sortOrder = 'asc', statusSort = 'active' } = req.query; // statusSort로 변경, 기본값: active
  const pageInt = parseInt(page, 10);
  const limitInt = parseInt(limit, 10);

  try {
    // 전체 항목 수 계산 (필터링 없이)
    const totalItems = await prisma.hospital_name.count();
    const totalPages = Math.ceil(totalItems / limitInt);

    // sortOrder에 따라 정렬 방향 결정
    const orderByField = sortOrder === 'none' ? 'id' : 'hospital_code';
    const orderDirection = sortOrder === 'none' ? 'desc' : sortOrder;

    // statusSort에 따라 정렬 조건 설정
    let orderByClause = [];

    if (statusSort === 'active') {
      // 진행중(status=1)을 먼저, 그 다음 hospital_code 정렬
      orderByClause = [
        { status: 'asc' }, // status=1이 먼저 오도록
        { [orderByField]: orderDirection }
      ];
    } else if (statusSort === 'inactive') {
      // 종료(status=2)를 먼저, 그 다음 hospital_code 정렬
      orderByClause = [
        { status: 'desc' }, // status=2가 먼저 오도록
        { [orderByField]: orderDirection }
      ];
    } else {
      // statusSort === 'none': hospital_code만으로 정렬
      orderByClause = [
        { [orderByField]: orderDirection }
      ];
    }

    const hospitals = await prisma.hospital_name.findMany({
      skip: (pageInt - 1) * limitInt,
      take: limitInt,
      orderBy: orderByClause,
    });

    res.json({
      items: hospitals,
      totalPages,
      currentPage: pageInt,
    });
  } catch (error) {
    console.error("Error fetching hospitals:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 병원 정보 조회 페이지네이션 없고 상태가 1인 경우
async function getHospitals(req, res) {
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc", // ID를 기준으로 내림차순 정렬
      },
    });

    res.json({
      items: hospitals,
    });
  } catch (error) {
    console.error("Error fetching hospitals:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 병원 추가
async function addHospital(req, res) {
  log('API 호출: POST /admin/listsetting/hospitals', req.userId);
  const { name, status, hospital_code, public_name } = req.body;

  // 필수 값 확인
  if (!name) {
    return res.status(400).send("병원 이름은 필수입니다.");
  }
  if (!hospital_code) {
    return res.status(400).send("병원 코드는 필수입니다.");
  }

  // 병원 코드 형식 조정
  let formattedHospitalCode = hospital_code.toString().padStart(3, "0");

  try {
    // 조정된 병원 코드로 이미 존재하는지 확인
    const existingHospital = await prisma.hospital_name.findFirst({
      where: { hospital_code: formattedHospitalCode },
    });

    if (existingHospital) {
      return res.status(405).send("이미 존재하는 병원 코드입니다."); // 405 상태 코드로 반환
    }

    // 병원 추가
    const newHospital = await prisma.hospital_name.create({
      data: { name, status, hospital_code: formattedHospitalCode, public_name },
    });

    res.status(201).json(newHospital);
  } catch (error) {
    console.error("병원 추가 중 오류 발생:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 병원 정보 수정
async function updateHospital(req, res) {
  log('API 호출: PUT /admin/listsetting/hospitals/:id', req.userId);
  const { id } = req.params;
  const { hospital_code, manager, name, status, public_name } = req.body;

  try {
    const updatedHospital = await prisma.hospital_name.update({
      where: { id: parseInt(id) },
      data: {
        hospital_code,
        manager,
        name,
        status: parseInt(status), // status를 숫자 타입으로 변환
        public_name,
      },
    });
    res.json(updatedHospital);
  } catch (error) {
    console.error("Error updating hospital:", error);
    if (error.code === "P2025") {
      return res.status(404).send("병원을 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

// 병원 삭제
async function deleteHospital(req, res) {
  log('API 호출: DELETE /admin/listsetting/hospitals/:id', req.userId);
  const { id } = req.params;
  try {
    const deletedHospital = await prisma.hospital_name.delete({
      where: { id: parseInt(id) },
    });
    res.json(deletedHospital);
  } catch (error) {
    console.error("Error deleting hospital:", error);
    if (error.code === "P2025") {
      return res.status(404).send("병원을 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

module.exports = {
  getHospitalsPage,
  getHospitals,
  addHospital,
  updateHospital,
  deleteHospital,
};