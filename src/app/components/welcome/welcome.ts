import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { environment } from '../../../environments/environment';
import { clearAuthSession, isTokenValid } from '../../core/utils/jwt.util';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './welcome.html',
  styleUrl: './welcome.css',
})
export class WelcomeComponent implements OnInit {
  private router = inject(Router);
  readonly theme = inject(ThemeService);

  ngOnInit() {
    const token = localStorage.getItem('access_token');
    if (isTokenValid(token)) {
      this.router.navigate(['/dashboard']);
    } else if (token) {
      clearAuthSession();
    }
  }

  loginWithGoogle() {
    window.location.href = `${environment.apiUrl}/auth/google`;
  }
}
