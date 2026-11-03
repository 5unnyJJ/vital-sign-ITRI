import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useNavStore = defineStore('nav', () => {
  const currentScreen = ref('overview')
  const currentView = ref('day')
  const currentTable = ref(null)
  const currentPage = ref(0)
  // 側欄「說明」項目要求總覽頁開啟對應彈窗：{ kind: 'guide' | 'line' | 'tour', at }
  const helpRequest = ref(null)
  return { currentScreen, currentView, currentTable, currentPage, helpRequest }
})
