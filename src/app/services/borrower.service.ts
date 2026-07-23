import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { Borrower } from '../models/borrower.model';

@Injectable({ providedIn: 'root' })
export class BorrowerService {
  private readonly borrowers$: Observable<Borrower[]>;
  private readonly loadError = signal<string | null>(null);
  private readonly loading = signal(true);

  readonly error = this.loadError.asReadonly();
  readonly isLoading = this.loading.asReadonly();

  constructor(private readonly http: HttpClient) {
    this.borrowers$ = this.http.get<Borrower[]>('assets/mock-borrowers.json').pipe(
      tap(() => {
        this.loading.set(false);
        this.loadError.set(null);
      }),
      catchError(() => {
        this.loading.set(false);
        this.loadError.set('Unable to load portfolio. Retry or contact platform support.');
        return of([] as Borrower[]);
      }),
      shareReplay(1)
    );
  }

  getAll(): Observable<Borrower[]> {
    return this.borrowers$;
  }

  getById(id: string): Observable<Borrower | undefined> {
    return this.borrowers$.pipe(map((borrowers) => borrowers.find((b) => b.id === id)));
  }
}
