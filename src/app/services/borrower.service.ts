import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { Borrower } from '../models/borrower.model';

@Injectable({ providedIn: 'root' })
export class BorrowerService {
  private readonly borrowers$: Observable<Borrower[]>;

  constructor(private readonly http: HttpClient) {
    this.borrowers$ = this.http.get<Borrower[]>('assets/mock-borrowers.json').pipe(
      shareReplay(1)
    );
  }

  getAll(): Observable<Borrower[]> {
    return this.borrowers$;
  }

  getById(id: string): Observable<Borrower | undefined> {
    return this.borrowers$.pipe(
      map((borrowers) => borrowers.find((b) => b.id === id))
    );
  }
}
