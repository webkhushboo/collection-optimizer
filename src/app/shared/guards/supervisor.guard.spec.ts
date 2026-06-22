import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { supervisorGuard } from './supervisor.guard';
import { AuthService } from '../../services/auth.service';

describe('supervisorGuard', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Router,
          useValue: {
            createUrlTree: jasmine
              .createSpy('createUrlTree')
              .and.returnValue({} as UrlTree),
          },
        },
      ],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    auth.switchRole('agent');
  });

  it('should allow supervisor to access audit route', () => {
    auth.switchRole('supervisor');
    const result = TestBed.runInInjectionContext(() => supervisorGuard({} as never, {} as never));
    expect(result).toBeTrue();
  });

  it('should redirect agent away from audit route', () => {
    const result = TestBed.runInInjectionContext(() => supervisorGuard({} as never, {} as never));
    expect(router.createUrlTree).toHaveBeenCalledWith(['/dashboard']);
    expect(result).toEqual({} as UrlTree);
  });
});
