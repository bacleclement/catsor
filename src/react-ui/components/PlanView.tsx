/**
 * Plan View Component
 * 
 * Displays the agent's execution plan showing all steps and their status.
 * This provides transparency into how the agent is processing the query.
 */

import React from 'react';
import { Plan } from '../App';

interface PlanViewProps {
  plan: Plan;
}

interface StepOutcome {
  status: 'success' | 'failed' | 'timeout';
  summary: string;
  toolCalls: Array<{
    name: string;
    args: unknown;
    result: unknown;
  }>;
}

const PlanView: React.FC<PlanViewProps> = ({ plan }) => {
  const getCheckboxIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return '☑'; // Checked box
      case 'failed':
        return '☒'; // X in box
      case 'in_progress':
        return '◐'; // Loading/half-filled
      case 'pending':
        return '☐'; // Empty box
      default:
        return '☐';
    }
  };

  const getStatusClass = (status: string) => {
    return `step-status status-${status}`;
  };

  const renderToolCalls = (outcome: StepOutcome) => {
    if (!outcome || !outcome.toolCalls || outcome.toolCalls.length === 0) {
      return null;
    }

    return (
      <div className="tool-calls">
        {outcome.toolCalls.map((call, idx) => (
          <div key={idx} className="tool-call">
            <div className="tool-call-header">
              I am calling <strong>{call.name}</strong>, with arguments{' '}
              <code>{JSON.stringify(call.args).slice(0, 100)}</code>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="plan-view">
      <div className="plan-steps">
        {plan.steps.map((step) => {
          const outcome = step.result as StepOutcome | undefined;
          
          return (
            <div key={step.id} className={`plan-step ${getStatusClass(step.status)}`}>
              <div className="step-checkbox-line">
                <span className={`step-checkbox ${getStatusClass(step.status)}`}>
                  {getCheckboxIcon(step.status)}
                </span>
                <span className="step-title">{step.title}</span>
              </div>
              
              {step.status === 'in_progress' && outcome && (
                <div className="step-details">
                  {renderToolCalls(outcome)}
                </div>
              )}

              {step.status === 'completed' && outcome && (
                <div className="step-summary">
                  {outcome.summary}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PlanView;

