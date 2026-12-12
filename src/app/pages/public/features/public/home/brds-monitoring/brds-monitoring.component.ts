import { Component } from '@angular/core';

export interface MonitoringHexagon {
  id: string;
  title: string;
  icon: string;
  color: string;
  positionClass: string;
}

export interface OversightItem {
  title: string;
  desc: string;
  icon: string;
  accent: 'navy' | 'orange' | 'green' | 'teal';
}

export interface MonitoringStat {
  value: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-brds-monitoring',
  standalone: true,
  templateUrl: './brds-monitoring.component.html',
  styleUrl: './brds-monitoring.component.css'
})
export class BrdsMonitoringComponent {
  readonly hexagons: MonitoringHexagon[] = [
    { id: '01', title: 'Visit Completion Reports', icon: 'bi-clipboard2-check', color: '#559AA5', positionClass: 'hex-pos-1' },
    { id: '02', title: 'Target vs. Achievement Analysis', icon: 'bi-bullseye', color: '#F5A000', positionClass: 'hex-pos-2' },
    { id: '03', title: 'Officer-wise Performance', icon: 'bi-person-check', color: '#A1B600', positionClass: 'hex-pos-3' },
    { id: '04', title: 'Block-wise & District-wise Summaries', icon: 'bi-diagram-3', color: '#60A84F', positionClass: 'hex-pos-4' },
    { id: '05', title: 'Exception & Red-Flag Reports', icon: 'bi-flag', color: '#15966D', positionClass: 'hex-pos-5' },
    { id: '06', title: 'Exportable MIS Reports (PDF / Excel)', icon: 'bi-file-earmark-spreadsheet', color: '#087184', positionClass: 'hex-pos-6' }
  ];

  readonly oversightItems: OversightItem[] = [
    {
      title: 'State to Panchayat Drill-Down',
      desc: 'Structured visibility across all administrative tiers.',
      icon: 'bi-diagram-3-fill',
      accent: 'navy'
    },
    {
      title: 'Exception & Red-Flag Alerts',
      desc: 'Early identification of overdue or incomplete visits.',
      icon: 'bi-flag-fill',
      accent: 'orange'
    },
    {
      title: 'Verified Evidence Audit',
      desc: 'Cross-check GPS coordinates, timestamps & photos.',
      icon: 'bi-patch-check-fill',
      accent: 'green'
    },
    {
      title: 'Exportable MIS Summaries',
      desc: 'Ready-to-share PDF & Excel review reports.',
      icon: 'bi-file-earmark-spreadsheet-fill',
      accent: 'teal'
    }
  ];

  readonly stats: MonitoringStat[] = [
    { value: '38', label: 'Districts Covered', icon: 'bi-map' },
    { value: '534', label: 'Blocks Monitored', icon: 'bi-grid-3x3-gap' },
    { value: '8,463', label: 'Field Visits Tracked', icon: 'bi-geo-alt' },
    { value: '96%', label: 'Data Verification Rate', icon: 'bi-shield-check' }
  ];
}
