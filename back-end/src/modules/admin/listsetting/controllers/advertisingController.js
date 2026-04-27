const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 매체 정보 조회
async function getAdvertisingCompaniesPage(req, res) {
  const { page = 1, limit = 10 } = req.query;
  const pageInt = parseInt(page, 10);
  const limitInt = parseInt(limit, 10);

  try {
    const totalItems = await prisma.advertising_company.count(); // 전체 항목 수 계산
    const totalPages = Math.ceil(totalItems / limitInt); // 전체 페이지 수 계산

    const advertisingCompanies = await prisma.advertising_company.findMany({
      skip: (pageInt - 1) * limitInt,
      take: limitInt,
      orderBy: {
        id: "desc", // ID를 기준으로 내림차순 정렬
      },
    });

    res.json({
      items: advertisingCompanies,
      totalPages, // 전체 페이지 수 반환
      currentPage: pageInt, // 현재 페이지 반환
    });
  } catch (error) {
    console.error("Error fetching advertising companies:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

async function getAdvertisingCompanies(req, res) {
  try {
    const advertisingCompanies = await prisma.advertising_company.findMany({
      orderBy: {
        id: "desc", // ID를 기준으로 내림차순 정렬
      },
    });

    res.json({
      items: advertisingCompanies,
    });
  } catch (error) {
    console.error("Error fetching advertising companies:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 매체 추가
async function addAdvertisingCompany(req, res) {
  log('API 호출: POST /admin/listsetting/advertising_companies', req.userId);
  const { name, status } = req.body;
  if (!name) {
    return res.status(400).send("매체 이름은 필수입니다.");
  }
  try {
    const newAdvertisingCompany = await prisma.advertising_company.create({
      data: { name, status },
    });
    res.status(201).json(newAdvertisingCompany);
  } catch (error) {
    console.error("Error adding advertising company:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 매체 정보 수정
async function updateAdvertisingCompany(req, res) {
  log('API 호출: PUT /admin/listsetting/advertising_companies/:id', req.userId);
  const { id } = req.params;
  const { name, status } = req.body;
  try {
    const updatedAdvertisingCompany = await prisma.advertising_company.update({
      where: { id: parseInt(id) },
      data: { name, status },
    });
    res.json(updatedAdvertisingCompany);
  } catch (error) {
    console.error("Error updating advertising company:", error);
    if (error.code === "P2025") {
      return res.status(404).send("매체를 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

// 매체 삭제
async function deleteAdvertisingCompany(req, res) {
  log('API 호출: DELETE /admin/listsetting/advertising_companies/:id', req.userId);
  const { id } = req.params;
  try {
    const deletedAdvertisingCompany = await prisma.advertising_company.delete({
      where: { id: parseInt(id) },
    });
    res.json(deletedAdvertisingCompany);
  } catch (error) {
    console.error("Error deleting advertising company:", error);
    if (error.code === "P2025") {
      return res.status(404).send("매체를 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

module.exports = {
  getAdvertisingCompaniesPage,
  getAdvertisingCompanies,
  addAdvertisingCompany,
  updateAdvertisingCompany,
  deleteAdvertisingCompany,
};