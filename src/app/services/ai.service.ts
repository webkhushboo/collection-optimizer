import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { Borrower } from '../models/borrower.model';
import {
  BorrowerSegment,
  RecommendedAction,
  CommunicationChannel,
} from '../models/recommendation.model';

@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly apiUrl = environment.aiApiUrl;

  constructor(private readonly http: HttpClient) {}

  generateMessage(
    borrower: Borrower,
    segment: BorrowerSegment,
    action: RecommendedAction,
    channel: CommunicationChannel
  ): Observable<string> {
    if (!environment.aiToken) {
      return of(this.buildFallbackMessage(borrower, segment, action, channel));
    }

    const prompt = this.buildMessagePrompt(borrower, segment, action, channel);
    return this.queryLlm(prompt).pipe(
      map((response) => response.trim() || this.buildFallbackMessage(borrower, segment, action, channel)),
      catchError(() => of(this.buildFallbackMessage(borrower, segment, action, channel)))
    );
  }

  explainRecommendation(question: string, context: string): Observable<string> {
    if (!environment.aiToken) {
      return of(this.buildFallbackExplanation(context));
    }

    const prompt = `You are a collections strategy assistant. Answer the following question clearly and professionally for a collections agent. Keep the response concise (3-5 sentences). Do not include sensitive internal scoring details.

Context:
${context}

Question: ${question}`;

    return this.queryLlm(prompt).pipe(
      map((response) => response.trim() || this.buildFallbackExplanation(context)),
      catchError(() => of(this.buildFallbackExplanation(context)))
    );
  }

  private queryLlm(prompt: string): Observable<string> {
    const headers = new HttpHeaders({
      Authorization: `Bearer ${environment.aiToken}`,
      'Content-Type': 'application/json',
    });

    return this.http
      .post<{ response?: string; result?: string; text?: string; message?: string }>(
        this.apiUrl,
        { prompt },
        { headers }
      )
      .pipe(
        map((body) => {
          const text =
            body.response ?? body.result ?? body.text ?? body.message ?? '';
          if (!text) {
            console.warn('[AiService] LLM returned empty response:', body);
          }
          return text;
        }),
        catchError((err) => {
          console.error('[AiService] LLM API error:', err?.status, err?.message ?? err);
          return of('');
        })
      );
  }

  private buildMessagePrompt(
    borrower: Borrower,
    segment: BorrowerSegment,
    action: RecommendedAction,
    channel: CommunicationChannel
  ): string {
    return `Write a customer-safe, empathetic collections outreach message for the following scenario.
Do not use threatening language. Be professional, concise, and action-oriented.

Borrower Name: ${borrower.name}
Days Past Due: ${borrower.daysPastDue}
Overdue Amount: ₹${borrower.overdueAmount.toLocaleString('en-IN')}
Segment: ${segment}
Recommended Action: ${action}
Channel: ${channel}

Write only the message body suitable for ${channel}. No subject lines unless email.`;
  }

  private buildFallbackMessage(
    borrower: Borrower,
    segment: BorrowerSegment,
    action: RecommendedAction,
    channel: CommunicationChannel
  ): string {
    const amount = `₹${borrower.overdueAmount.toLocaleString('en-IN')}`;

    if (action === 'Hardship Support') {
      return `Dear ${borrower.name}, we understand you may be facing financial difficulties. Our hardship support team is here to help you explore flexible repayment options for your outstanding balance of ${amount}. Please reply or call us to discuss a plan that works for you.`;
    }

    if (action === 'Payment Plan Offer') {
      return `Dear ${borrower.name}, your account shows an overdue balance of ${amount} (${borrower.daysPastDue} days past due). We'd like to offer you a structured payment plan to help you get back on track. Please contact us to review available options.`;
    }

    if (action === 'Escalation' || action === 'Manual Review') {
      return `Dear ${borrower.name}, this is an important notice regarding your overdue account balance of ${amount}. Immediate attention is required. Please contact our collections team at your earliest convenience to resolve this matter.`;
    }

    if (channel === 'SMS') {
      return `Hi ${borrower.name}, your payment of ${amount} is ${borrower.daysPastDue} days overdue. Please pay or contact us to discuss options. Reply HELP for assistance.`;
    }

    return `Dear ${borrower.name},\n\nWe hope this message finds you well. Our records show an outstanding balance of ${amount}, currently ${borrower.daysPastDue} days past due.\n\nAs a valued customer (${segment}), we encourage you to take action: ${action}. Please reach out to us or use our online portal to make a payment.\n\nThank you for your prompt attention.`;
  }

  private buildFallbackExplanation(context: string): string {
    return `Based on the borrower's profile:\n\n${context}\n\nThis recommendation was generated using deterministic segmentation rules and a recovery probability scoring model to prioritize the most effective outreach strategy.`;
  }
}
