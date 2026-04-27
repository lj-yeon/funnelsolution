# 백엔드 새로운 폴더 구조

## 📁 폴더 구조

```
src/
├── app.js
├── routes/
│   └── index.js
├── modules/
│   ├── mainReport/
│   │   ├── routes.js
│   │   └── controllers/
│   │       └── @@controller.js
│   ├── branchList/
│   │   ├── routes.js
│   │   └── controllers/
│   │       └── @@controller.js
│   ├── dblist/
│   │   ├── routes.js
│   │   └── controllers/
│   │       └── @@controller.js
│   ├── advertisingExpenses/
│   │   ├── input/
│   │   │   ├── routes.js
│   │   │   └── controllers/
│   │   │       └── @@controller.js
│   │   └── monitor/
│   │       ├── routes.js
│   │       └── controllers/
│   │           └── @@controller.js
│   ├── performanceReport/
│   │   ├── routes.js
│   │   └── controllers/
│   │       └── @@controller.js
│   ├── tm/
│   │   ├── main/
│   │   │   ├── routes.js
│   │   │   └── controllers/
│   │   │       └── @@controller.js
│   │   ├── workStatus/
│   │   │   ├── routes.js
│   │   │   └── controllers/
│   │   │       └── @@controller.js
│   │   ├── call/
│   │   │   ├── routes.js
│   │   │   └── controllers/
│   │   │       └── @@controller.js
│   │   └── notice/
│   │       ├── routes.js
│   │       └── controllers/
│   │           └── @@controller.js
│   ├── code/
│   │   ├── routes.js
│   │   └── controllers/
│   │       └── @@controller.js
│   └── admin/
│       ├── listsetting/
│       │   ├── routes.js
│       │   └── controllers/
│       │       └── @@controller.js
│       ├── blacklist/
│       │   ├── routes.js
│       │   └── controllers/
│       │       └── @@controller.js
│       ├── user/
│       │   ├── routes.js
│       │   └── controllers/
│       │       └── @@controller.js
│       └── revenue/
│           ├── routes.js
│           └── controllers/
│               └── @@controller.js
└── middleware/
    ├── authMiddleware.js
    └── fileupload.js
```