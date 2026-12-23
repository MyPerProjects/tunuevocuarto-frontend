import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatTooltipModule],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css',
})
export class MainLayoutComponent {
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  mobileMenuOpen = signal(false);

  menuItems = [
    { icon: 'dashboard', label: 'Panel de Control', shortLabel: 'Inicio', route: '/dashboard' },
    { icon: 'business', label: 'Propiedades', shortLabel: 'Edificios', route: '/properties' },
    { icon: 'description', label: 'Contratos', shortLabel: 'Contratos', route: '/leases' },
    { icon: 'people', label: 'Inquilinos', shortLabel: 'Inquilinos', route: '/tenants' },
    { icon: 'smartphone', label: 'WhatsApp', shortLabel: 'WhatsApp', route: '/whatsapp' },
    { icon: 'person', label: 'Mi Perfil', shortLabel: 'Perfil', route: '/profile' },
  ];

  mobileBottomItems = this.menuItems.slice(0, 5);

  toggleMobileMenu() {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu() {
    this.mobileMenuOpen.set(false);
  }

  get currentPageTitle(): string {
    const url = this.router.url;
    if (url.startsWith('/properties') || url.startsWith('/property-designer')) return 'Propiedades';
    if (url.startsWith('/tenants')) return 'Inquilinos';
    if (url.startsWith('/leases')) return 'Contratos';
    if (url.startsWith('/whatsapp')) return 'Vincular WhatsApp';
    if (url.startsWith('/profile')) return 'Mi Perfil';
    return 'Panel de Control';
  }
}
