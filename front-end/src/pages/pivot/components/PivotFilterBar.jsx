import React, { useState, useCallback, useEffect } from 'react'
import DatePicker from 'react-datepicker'
import { startOfDay, subDays, format } from 'date-fns'
import axios from 'axios'

import 'react-datepicker/dist/react-datepicker.css'

// ---------------------------------------------------------------------------
// 단축 버튼 정의
// ---------------------------------------------------------------------------
const SHORTCUT_BUTTONS = [
  {
    label: '금일',
    getRange: () => {
      const today = startOfDay(new Date())
      return { start: today, end: today }
    },
  },
  {
    label: '전일',
    getRange: () => {
      const yesterday = startOfDay(subDays(new Date(), 1))
      return { start: yesterday, end: yesterday }
    },
  },
  {
    label: '최근3일',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 3)),
      end: startOfDay(subDays(new Date(), 1)),
    }),
  },
  {
    label: '최근7일',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 7)),
      end: startOfDay(subDays(new Date(), 1)),
    }),
  },
  {
    label: '최근14일',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 14)),
      end: startOfDay(subDays(new Date(), 1)),
    }),
  },
  {
    label: '최근30일',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 30)),
      end: startOfDay(subDays(new Date(), 1)),
    }),
  },
]

// ---------------------------------------------------------------------------
// 메인 컴포넌트
// ---------------------------------------------------------------------------
function PivotFilterBar({ onDataLoaded, isLoading, setIsLoading, isSyncing, setIsSyncing, onSyncReady, onSyncComplete }) {
  const [startDate, setStartDate] = useState(startOfDay(new Date()))
  const [endDate, setEndDate] = useState(startOfDay(new Date()))

  const handleShortcut = useCallback((getRange) => {
    const { start, end } = getRange()
    setStartDate(start)
    setEndDate(end)
  }, [])

  const isActiveShortcut = useCallback((getRange) => {
    const { start, end } = getRange()
    return (
      startDate && endDate &&
      format(startDate, 'yyyy-MM-dd') === format(start, 'yyyy-MM-dd') &&
      format(endDate, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')
    )
  }, [startDate, endDate])

  const handleSearch = useCallback(async () => {
    if (!startDate || !endDate) {
      alert('날짜를 선택해주세요.')
      return
    }
    if (setIsLoading) setIsLoading(true)
    try {
      const body = {}
      if (startDate) body.startDate = format(startDate, 'yyyy-MM-dd')
      if (endDate) body.endDate = format(endDate, 'yyyy-MM-dd')

      const response = await axios.post('/api/pivot/data', body)
      if (response.data?.success) {
        onDataLoaded(response.data.data || [], response.data.todayImpressionsMap || {})
      } else {
        onDataLoaded([], {})
      }
    } catch (error) {
      console.error('[PivotFilterBar] 데이터 조회 오류:', error)
      onDataLoaded([], {})
    } finally {
      if (setIsLoading) setIsLoading(false)
    }
  }, [startDate, endDate, onDataLoaded, setIsLoading])

  const handleSync = useCallback(async () => {
    setIsSyncing(true)
    try {
      const response = await axios.post(
        '/api/pivot/sync',
        {},
        { timeout: 1800000 }
      )
      if (response.data?.success) {
        const cooldownUntil = response.data.cooldownUntil || (Date.now() + 30 * 60 * 1000)
        if (onSyncComplete) onSyncComplete(cooldownUntil)
        alert(`오늘 데이터 동기화가 시작됐습니다.\n광고 플랫폼 데이터 수집 및 광고비 반영에 10~15분 소요됩니다.\n완료 후 다시 조회해주세요.`)
      } else {
        alert(`동기화 실패: ${response.data?.msg || '알 수 없는 오류'}`)
      }
    } catch (error) {
      if (error.response?.status === 429) {
        const remaining = error.response.data?.remainingMinutes || '?'
        const cooldownUntil = error.response.data?.cooldownUntil || (Date.now() + remaining * 60 * 1000)
        if (onSyncComplete) onSyncComplete(cooldownUntil)
        alert(`${remaining}분 후에 다시 시도해주세요.`)
      } else if (error.code === 'ECONNABORTED') {
        alert('동기화 서버 연결에 실패했습니다. 잠시 후 다시 시도해주세요.')
      } else {
        alert(`동기화 오류: ${error.response?.data?.msg || error.message}`)
      }
    } finally {
      setIsSyncing(false)
    }
  }, [setIsSyncing, onSyncComplete])

  useEffect(() => {
    if (onSyncReady) onSyncReady(handleSync)
  }, [handleSync, onSyncReady])

  return (
    <div className="pfb-container">
      {/* 날짜 범위 picker */}
      <div className="pfb-date-range">
        <DatePicker
          selected={startDate}
          onChange={setStartDate}
          selectsStart
          startDate={startDate}
          endDate={endDate}
          dateFormat="yyyy-MM-dd"
          placeholderText="시작일"
          className="pfb-datepicker-input"
        />
        <span className="pfb-date-sep">~</span>
        <DatePicker
          selected={endDate}
          onChange={setEndDate}
          selectsEnd
          startDate={startDate}
          endDate={endDate}
          minDate={startDate}
          dateFormat="yyyy-MM-dd"
          placeholderText="종료일"
          className="pfb-datepicker-input"
        />
      </div>

      {/* 단축 버튼 그룹 */}
      <div className="pfb-shortcuts">
        {SHORTCUT_BUTTONS.map((btn) => (
          <button
            key={btn.label}
            type="button"
            className={`pfb-shortcut-btn${isActiveShortcut(btn.getRange) ? ' active' : ''}`}
            onClick={() => handleShortcut(btn.getRange)}
            disabled={isLoading}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* 검색 버튼 */}
      <button
        type="button"
        className="pfb-search-btn"
        onClick={handleSearch}
        disabled={isLoading || isSyncing}
      >
        {isLoading ? '검색 중...' : '검색'}
      </button>
    </div>
  )
}

export default PivotFilterBar
