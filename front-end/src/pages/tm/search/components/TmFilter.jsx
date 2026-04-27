import React, { useState, useEffect } from "react";
import axios from "axios";
import FilterInput from "./FilterInput";
import filterFields from "../../../../utils/filterFields";
import DataInputModal from "./DataInputModal";

// 초기 필터 상태 생성
const initialFilterState = filterFields.reduce((acc, field) => {
  if (field.type === "dateRange") {
    acc[field.name] = { startDate: "", endDate: "" };
  } else {
    acc[field.name] = "";
  }
  return acc;
}, {});


const TmFilter = ({
  onFilterChange,
  activeUsers, // 담당자
  filterValues, // 필터값
  setFilterValues, // 필터값 설정
  handleSearch, // 검색 함수
  loginUser, // 로그인 유저
  setCurrentPage, // 현재 페이지 설정
}) => {
  // const [filter, setFilter] = useState(initialFilterState);
  const [hospitals, setHospitals] = useState([]);
  const [advertisingCompanies, setAdvertisingCompanies] = useState([]);
  const [dataInputModalOpen, setDataInputModalOpen] = useState(false);

  // 부모의 filterValues가 변경되면 로컬 상태 업데이트
  useEffect(() => {
    setFilterValues(initialFilterState);
  }, []);

  const fetchListData = async () => {
    try {
      const hospitalResponse = await axios.get("/api/tm-search/hospitals");
      const hospitalOptions = hospitalResponse.data.items.map((hospital) => ({
        value: hospital.id.toString(),
        label: hospital.name,
      }));

      if (loginUser.hospital_name_id === 3069) {
        // 창원 전용: hospital_name_id가 3069인 경우 병원 id 3069만 표시하고 "창원C"를 "창원 365 바른치과"로 변경
        const hospital3069 = hospitalOptions.filter((hospital) =>
          hospital.value === "3069"
        );
        const formattedHospitals = hospital3069.length > 0 
          ? hospital3069.map(hospital => ({
              ...hospital,
              label: hospital.label === "창원C" ? "창원 365 바른치과" : hospital.label
            }))
          : [{ value: "3069", label: "창원 365 바른치과" }];
        setHospitals(formattedHospitals);
      } else if (loginUser.role === 6 && loginUser.hospital_name_ids) {
        // Role 6: 할당된 병원 목록만 필터링
        const hospitalIds = Array.isArray(loginUser.hospital_name_ids)
          ? loginUser.hospital_name_ids.map(id => id.toString())
          : loginUser.hospital_name_ids.split(',').map(id => id.trim());

        const availableHospitals = hospitalOptions.filter((hospital) =>
          hospitalIds.includes(hospital.value)
        );
        setHospitals(availableHospitals);
      } else {
        // role이 6가 아닐 경우 전체 병원 목록
        setHospitals([{ value: "", label: "병원 전체" }, ...hospitalOptions]);
      }
    } catch (error) {
      console.error("병원 데이터 불러오기 실패:", error);
      // 에러 발생시 빈 배열로 설정
      setHospitals([{ value: "", label: "병원 전체" }]);
    }

    try {
      const companyResponse = await axios.get(
        "/api/tm-search/advertising_companies"
      );
      const companyOptions = companyResponse.data.items.map((company) => ({
        value: company.id.toString(),
        label: company.name,
      }));
      setAdvertisingCompanies([
        { value: "", label: "매체 전체" },
        ...companyOptions,
      ]);
    } catch (error) {
      console.error("광고회사 데이터 불러오기 실패:", error);
      // 에러 발생시 기본값 설정
      setAdvertisingCompanies([{ value: "", label: "매체 전체" }]);
    }
  };

  useEffect(() => {
    // loginUser가 설정된 후에 병원 목록 가져오기
    if (loginUser?.user_id !== undefined) {
      fetchListData();
      // 창원 전용: hospital_name_id가 3069인 경우 기본값 3069 설정
      if (loginUser.hospital_name_id === 3069) {
        setFilterValues(prev => ({
          ...prev,
          hospital_name_id: "3069"
        }));
      }
    }
  }, [loginUser?.user_id]);

const handleInputChange = (e) => {
  // dateRange 타입은 { name, value: { startDate, endDate } } 형식으로 들어옴
  if (typeof e === "object" && e.target && typeof e.target.value === "object") {
    const { name, value } = e.target;
    const newFilter = {
      ...filterValues,
      [name]: {
        ...filterValues[name],
        ...value,
      },
    };
    setFilterValues(newFilter);
  } else {
    const { name, value } = e.target;
    const newFilter = { ...filterValues, [name]: value };
    setFilterValues(newFilter);
  }
};


const handleSubmit = (e) => {
  e.preventDefault();

  const flattened = {
    ...filterValues,
    startDate: filterValues.dateRange?.startDate || "",
    endDate: filterValues.dateRange?.endDate || "",
    follow_up_startDate: filterValues.follow_up_timeRange?.startDate || "",
    follow_up_endDate: filterValues.follow_up_timeRange?.endDate || "",
  };

  delete flattened.dateRange;
  delete flattened.follow_up_timeRange;

  // 검색 버튼 클릭 시 페이지를 1로 리셋하도록 resetPage=true 전달
  setCurrentPage(1);
  handleSearch(flattened, true);
};


  const handleReset = () => {
    setFilterValues(initialFilterState);
    onFilterChange(initialFilterState);
  };

  const handleOpenModal = () => {
    setDataInputModalOpen(true);
  };

  const handleCloseModal = () => {
    setDataInputModalOpen(false);
  };

  return (
    <div className="tm-filter">
      <form onSubmit={handleSubmit}>
        {filterFields.map((field) => {

          let fieldOptions = field.options;
          if (field.name === "hospital_name_id") {
            fieldOptions = hospitals;
          } else if (field.name === "advertising_company_id") {
            fieldOptions = advertisingCompanies;
          } else if (field.name === "user_id") {
            fieldOptions = [
              { value: "", label: "담당자 전체" },
              ...(activeUsers || []).map((user) => ({
                value: user.user_id.toString(),
                label: user.name,
              })),
            ];
          }
          return (
            <FilterInput
              key={field.name}
              label={field.label}
              name={field.name}
              type={field.type}
              value={filterValues[field.name]}
              onChange={handleInputChange}
              options={fieldOptions}
            />
          );
        })}
        <div className="form-actions">
          <button className="searchBtn" type="submit">
            검색
          </button>
          <button className="resetBtn" type="button" onClick={handleReset}>
            검색 초기화
          </button>
        </div>
      </form>
      <button className="dbInputBtn" type="button" onClick={handleOpenModal}>
          DB수동기입
      </button>
      {dataInputModalOpen && (
        <DataInputModal isOpen={handleOpenModal} onClose={handleCloseModal} />
      )}
    </div>
  );
};

export default TmFilter;
