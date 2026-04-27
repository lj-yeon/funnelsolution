const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 이벤트 정보 조회
async function getEventsPage(req, res) {
  const { page = 1, limit = 10 } = req.query;
  const pageInt = parseInt(page, 10);
  const limitInt = parseInt(limit, 10);

  try {
    const totalItems = await prisma.event_name.count(); // 전체 항목 수 계산
    const totalPages = Math.ceil(totalItems / limitInt); // 전체 페이지 수 계산

    const events = await prisma.event_name.findMany({
      skip: (pageInt - 1) * limitInt,
      take: limitInt,
      orderBy: {
        id: "desc", // ID를 기준으로 내림차순 정렬
      },
    });

    res.json({
      items: events,
      totalPages, // 전체 페이지 수 반환
      currentPage: pageInt, // 현재 페이지 반환
    });
  } catch (error) {
    console.error("Error fetching events:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

async function getEvents(req, res) {
  try {
    const events = await prisma.event_name.findMany({
      orderBy: {
        id: "desc", // ID를 기준으로 내림차순 정렬
      },
    });

    res.json({
      items: events,
    });
  } catch (error) {
    console.error("Error fetching events:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 이벤트 추가
async function addEvent(req, res) {
  log('API 호출: POST /admin/listsetting/events', req.userId);
  const { name, status } = req.body;
  if (!name) {
    return res.status(400).send("이벤트 이름은 필수입니다.");
  }
  try {
    const newEvent = await prisma.event_name.create({
      data: { name, status },
    });
    res.status(201).json(newEvent);
  } catch (error) {
    console.error("Error adding event:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 이벤트 정보 수정
async function updateEvent(req, res) {
  log('API 호출: PUT /admin/listsetting/events/:id', req.userId);
  const { id } = req.params;
  const { name, status } = req.body;
  try {
    const updatedEvent = await prisma.event_name.update({
      where: { id: parseInt(id) },
      data: { name, status },
    });
    res.json(updatedEvent);
  } catch (error) {
    console.error("Error updating event:", error);
    if (error.code === "P2025") {
      return res.status(404).send("이벤트를 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

// 이벤트 삭제
async function deleteEvent(req, res) {
  log('API 호출: DELETE /admin/listsetting/events/:id', req.userId);
  const { id } = req.params;
  try {
    const deletedEvent = await prisma.event_name.delete({
      where: { id: parseInt(id) },
    });
    res.json(deletedEvent);
  } catch (error) {
    console.error("Error deleting event:", error);
    if (error.code === "P2025") {
      return res.status(404).send("이벤트를 찾을 수 없습니다.");
    }
    res.status(500).send("서버 오류입니다.");
  }
}

module.exports = {
  getEventsPage,
  getEvents,
  addEvent,
  updateEvent,
  deleteEvent,
};