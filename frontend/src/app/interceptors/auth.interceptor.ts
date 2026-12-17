import { HttpBackend, HttpClient, HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, Observable, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AuthService } from '../services/auth/auth';
import { environment } from '../../environments/environment';

const API_BASE_URL = environment.apiUrl;

interface TokenRefreshResponse {
    access: string;
    refresh?: string;
}

let refreshRequest$: Observable<TokenRefreshResponse> | null = null;

function refreshAccessToken(
    http: HttpClient,
    refreshToken: string,
): Observable<TokenRefreshResponse> {
    if (!refreshRequest$) {
        refreshRequest$ = http
            .post<TokenRefreshResponse>(
                `${API_BASE_URL}/api/token/refresh/`,
                { refresh: refreshToken },
            )
            .pipe(
                tap((response) => {
                    localStorage.setItem('access_token', response.access);
                    if (response.refresh) {
                        localStorage.setItem('refresh_token', response.refresh);
                    }
                }),
                finalize(() => {
                    refreshRequest$ = null;
                }),
                shareReplay({ bufferSize: 1, refCount: false }),
            );
    }

    return refreshRequest$;
}

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {

    const authService = inject(AuthService);
    const http = new HttpClient(inject(HttpBackend));
    const token = localStorage.getItem('access_token');
    const isApiRequest = req.url.startsWith(`${API_BASE_URL}/`);
    const isAuthRequest =
        req.url === `${API_BASE_URL}/api/token/` ||
        req.url === `${API_BASE_URL}/api/token/refresh/`;

    let reqConToken = req;

    if (token && isApiRequest) {
        reqConToken = req.clone({
            setHeaders: { Authorization: `Bearer ${token}` }
        });
    }

    return next(reqConToken).pipe(
        catchError((error: HttpErrorResponse) => {

            if (error.status === 401 && isApiRequest && !isAuthRequest) {
                const refreshToken = localStorage.getItem('refresh_token');

                if (!refreshToken) {
                    authService.logout();
                    return throwError(() => error);
                }

                return refreshAccessToken(http, refreshToken).pipe(
                    switchMap((response) => {
                        const retryReq = reqConToken.clone({
                            setHeaders: { Authorization: `Bearer ${response.access}` }
                        });
                        return next(retryReq);
                    }),
                    catchError((refreshError) => {
                        authService.logout();
                        return throwError(() => refreshError);
                    })
                );
            }

            return throwError(() => error);
        })
    );
};
