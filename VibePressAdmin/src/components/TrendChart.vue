<template>
  <div class="trend-chart">
    <v-chart v-if="hasData" :option="option" autoresize style="width:100%;height:100%" />
    <el-empty v-else description="暂无访问数据" :image-size="80" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'

use([CanvasRenderer, LineChart, GridComponent, TooltipComponent, LegendComponent])

interface Point { date: string; pv: number; uv: number }
const props = defineProps<{ data: Point[] }>()

const hasData = computed(() => props.data.length > 0 && props.data.some((d) => d.pv > 0 || d.uv > 0))

const option = computed(() => ({
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderColor: '#e5e7eb',
    textStyle: { color: '#374151' },
  },
  legend: {
    data: ['PV', 'UV'], right: 0, top: 0,
    icon: 'roundRect', itemWidth: 14, itemHeight: 10, itemGap: 16,
    textStyle: { color: '#6b7280' },
  },
  grid: { left: 8, right: 12, top: 36, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: props.data.map((d) => d.date.slice(5)),
    axisLine: { lineStyle: { color: '#e5e7eb' } },
    axisTick: { show: false },
    axisLabel: { color: '#9ca3af' },
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    splitLine: { lineStyle: { color: '#f3f4f6' } },
    axisLabel: { color: '#9ca3af' },
  },
  series: [
    {
      name: 'PV', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
      data: props.data.map((d) => d.pv),
      lineStyle: { width: 2, color: '#6366f1' },
      itemStyle: { color: '#6366f1' },
      areaStyle: {
        color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [
          { offset: 0, color: 'rgba(99,102,241,0.28)' },
          { offset: 1, color: 'rgba(99,102,241,0)' },
        ] },
      },
    },
    {
      name: 'UV', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
      data: props.data.map((d) => d.uv),
      lineStyle: { width: 2, color: '#10b981', type: 'dashed' },
      itemStyle: { color: '#10b981' },
    },
  ],
}))
</script>

<style scoped>
.trend-chart { width: 100%; height: 300px; }
</style>