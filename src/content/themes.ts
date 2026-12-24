/** Bảng màu theo thời kỳ, đúng bộ màu người dùng đã chọn. */
export interface EraTheme {
  /** Nền trang. */
  nen: string
  /** Hai màu nhấn chính. */
  nhan: string
  nhan2: string
  /** Màu phụ. */
  phu: string
  /** Màu chữ nhấn, đủ tương phản trên nền sáng. */
  chu: string
  /** Mặt thẻ. */
  giay: string
}

export const themes: Record<string, EraTheme> = {
  'co-dai': { nen: '#EDE6D6', nhan: '#8C4A2F', nhan2: '#9A7B3E', phu: '#4F6D6A', chu: '#8C4A2F', giay: '#F8F4EA' },
  'bac-thuoc': { nen: '#E6E3DC', nhan: '#7A2E26', nhan2: '#3F5243', phu: '#5C4938', chu: '#7A2E26', giay: '#F5F3EE' },
  'tu-chu': { nen: '#F4EFE2', nhan: '#A62C2B', nhan2: '#B88A3B', phu: '#5C7A6B', chu: '#A62C2B', giay: '#FCFAF3' },
  'phan-tranh': { nen: '#F0E7D5', nhan: '#C2522B', nhan2: '#2C4A5E', phu: '#C99632', chu: '#A3401E', giay: '#FAF5EA' },
  'can-dai': { nen: '#EAE6DF', nhan: '#2F3E56', nhan2: '#9C7C38', phu: '#8F342A', chu: '#2F3E56', giay: '#F6F4EF' },
  'hien-dai': { nen: '#F7F7F5', nhan: '#C42828', nhan2: '#1E5F74', phu: '#D4A024', chu: '#C42828', giay: '#FFFFFF' },
}
