import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useHfStore = defineStore('hf', () => {
  const currentHfMemberId = ref(null)
  const hfMembersCache = ref([])
  const hfMetrics = ref(new Set(['bp', 'temp']))
  const hfVitalsCache = ref(null)

  return { currentHfMemberId, hfMembersCache, hfMetrics, hfVitalsCache }
})
