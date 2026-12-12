import { Component } from '@angular/core';

export interface WavyWorkflowStage {
  number: string;
  title: string;
  desc: string;
  color: string;
  position: 'above' | 'below';
  index: number;
}

@Component({
  selector: 'app-visit-monitoring-workflow',
  standalone: true,
  templateUrl: './visit-monitoring-workflow.component.html',
  styleUrl: './visit-monitoring-workflow.component.css'
})
export class VisitMonitoringWorkflowComponent {
  readonly stages: WavyWorkflowStage[] = [
    {
      number: '01',
      title: 'Schedule Visit',
      desc: 'Assigned officers receive inspection schedules and targets.',
      color: '#0D8290',
      position: 'above',
      index: 0
    },
    {
      number: '02',
      title: 'Visit Location',
      desc: 'Field functionaries reach the designated location.',
      color: '#079A7D',
      position: 'below',
      index: 1
    },
    {
      number: '03',
      title: 'Verify & Submit',
      desc: 'GPS, timestamp, check-in/check-out and supporting evidence are recorded.',
      color: '#62A94F',
      position: 'above',
      index: 2
    },
    {
      number: '04',
      title: 'Monitor & Analyze',
      desc: 'Supervisory officers review performance through the web dashboard.',
      color: '#F2A000',
      position: 'below',
      index: 3
    }
  ];
}
