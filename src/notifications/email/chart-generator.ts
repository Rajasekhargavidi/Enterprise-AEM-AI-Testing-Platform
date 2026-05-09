/* eslint-disable no-console -- surfaced for operators when Canvas fails to load */

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { ChartJSNodeCanvas } from 'chartjs-node-canvas';

import { EMAIL_CHART_CIDS, EMAIL_COLOR } from './constants';

import type { CoverageSlice } from './types';
import type { ChartConfiguration } from 'chart.js';

const pieWidth = 520;

const pieHeight = 300;

const barWidth = 560;

const barHeight = 340;

/** Re-use ChartJSNodeCanvas canvases across sends (recommended by chartjs-node-canvas docs). */

let pieRenderer: ChartJSNodeCanvas | undefined;

let barRenderer: ChartJSNodeCanvas | undefined;

function getPieRenderer(): ChartJSNodeCanvas {
  if (!pieRenderer) {
    pieRenderer = new ChartJSNodeCanvas({
      width: pieWidth,
      height: pieHeight,
      backgroundColour: EMAIL_COLOR.canvas,
    });
  }
  return pieRenderer;
}

function getBarRenderer(): ChartJSNodeCanvas {
  if (!barRenderer) {
    barRenderer = new ChartJSNodeCanvas({
      width: barWidth,
      height: barHeight,
      backgroundColour: EMAIL_COLOR.canvas,
    });
  }
  return barRenderer;
}

const PALETTE = [
  '#0284c7',
  '#0d9488',
  '#9333ea',
  '#ea580c',
  '#059669',
  '#7c3aed',
  '#db2777',
  '#0891b2',
];

/** KPI coverage donut (Chart.js Pie) → PNG bytes for CID embedding. Returns null when data or canvas fails. */

export async function renderCoveragePiePng(
  slices: readonly CoverageSlice[],
): Promise<Buffer | null> {
  const clean = slices.filter((s) => Number.isFinite(s.value) && s.value > 0);
  if (clean.length === 0) return null;

  try {
    const renderer = getPieRenderer();
    const configuration: ChartConfiguration = {
      type: 'pie',
      data: {
        labels: clean.map((s) => s.label),
        datasets: [
          {
            data: clean.map((s) => s.value),
            backgroundColor: clean.map((_, i) => PALETTE[i % PALETTE.length]),
            borderWidth: 1,
            borderColor: EMAIL_COLOR.canvas,
          },
        ],
      },
      options: {
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              color: EMAIL_COLOR.text,
              font: { size: 11, family: 'Segoe UI, Helvetica, Arial' },
            },
          },
          title: {
            display: true,
            text: 'Validation coverage composition',
            color: EMAIL_COLOR.text,
            font: { size: 14, weight: 'bold', family: 'Segoe UI, Helvetica, Arial' },
          },
        },
      },
    };

    return await renderer.renderToBuffer(configuration);
  } catch (error) {
    console.warn('[chart-generator] Coverage pie skipped:', error);
    return null;
  }
}

export interface DurationSeriesInput {
  readonly labels: readonly string[];

  readonly valuesMinutes: readonly number[];
}

/** Histogram of execution durations (Chart.js Bar) → PNG bytes. */

export async function renderDurationBarPng(series: DurationSeriesInput): Promise<Buffer | null> {
  const { labels, valuesMinutes } = series;
  if (labels.length === 0 || valuesMinutes.length !== labels.length) {
    return null;
  }

  try {
    const renderer = getBarRenderer();
    const configuration: ChartConfiguration = {
      type: 'bar',
      data: {
        labels: [...labels],
        datasets: [
          {
            label: 'Minutes',
            data: [...valuesMinutes],
            backgroundColor: '#0ea5e9',
            borderRadius: 4,
            barThickness: 22,
          },
        ],
      },
      options: {
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: 'Execution duration (recent runs)',
            color: EMAIL_COLOR.text,
            font: { size: 14, weight: 'bold', family: 'Segoe UI, Helvetica, Arial' },
          },
        },
        scales: {
          x: {
            ticks: {
              color: EMAIL_COLOR.muted,
              maxRotation: 45,
              minRotation: 45,
              font: { size: 10 },
            },
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { color: EMAIL_COLOR.muted },
            grid: { color: '#e2e8f0' },
            title: {
              display: true,
              text: 'Minutes',
              color: EMAIL_COLOR.muted,
            },
          },
        },
      },
    };

    return await renderer.renderToBuffer(configuration);
  } catch (error) {
    console.warn('[chart-generator] Duration bar skipped:', error);
    return null;
  }
}

export function getChartContentIds(): typeof EMAIL_CHART_CIDS {
  return EMAIL_CHART_CIDS;
}

// AI Generated Code by Deloitte + Cursor (END)
