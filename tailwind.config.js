/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
      spacing: {
        "admin-sidebar": "230px",
        "admin-content-x": "22px",
        "admin-content-y": "20px",
        "admin-card-height": "116px",
        "admin-icon-size": "56px",
        "admin-chart-height": "190px",
        "admin-panel-tall": "299px",
        "admin-panel-medium": "200px",
        "admin-panel-short": "186px",
      },
      boxShadow: { "admin-card": "0 1px 2px rgb(0 0 0 / .025)" },
      fontSize: {
        "admin-title": ["29px", { lineHeight: "1.12", fontWeight: "700" }],
        "admin-metric": ["28px", { lineHeight: "32px", fontWeight: "700" }],
        "admin-panel": ["15px", { lineHeight: "20px", fontWeight: "700" }],
        "admin-body": ["12px", { lineHeight: "16px" }],
        "admin-caption": ["10px", { lineHeight: "14px" }],
        "admin-small": ["11px", { lineHeight: "15px" }],
        "admin-label": ["14px", { lineHeight: "20px" }],
      },
  		borderRadius: {
            'admin-card': '10px',
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
            admin: {
              ink: 'hsl(var(--admin-ink))', gold: 'hsl(var(--admin-gold))', 'gold-dark': 'hsl(var(--admin-gold-dark))', 'icon-bg': 'hsl(var(--admin-icon-bg))',
              panel: 'hsl(var(--admin-panel))', page: 'hsl(var(--admin-page))', border: 'hsl(var(--admin-border))', muted: 'hsl(var(--admin-muted))',
              track: 'hsl(var(--admin-track))', grid: 'hsl(var(--admin-grid))', positive: 'hsl(var(--admin-positive))', 'positive-bg': 'hsl(var(--admin-positive-bg))',
              'positive-border': 'hsl(var(--admin-positive-border))', 'device-dark': '#20232b', 'device-muted': '#c9c1bb',
            },
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			gold: {
  				DEFAULT: 'hsl(var(--gold))',
  				light: 'hsl(var(--gold-light))',
  				dark: 'hsl(var(--gold-dark))'
  			},
  			chart: {
  				'1': 'hsl(var(--gold))',
  				'2': 'hsl(160 60% 45%)',
  				'3': 'hsl(197 37% 60%)',
  				'4': 'hsl(280 65% 60%)',
  				'5': 'hsl(340 75% 55%)'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)']
  		},
  		keyframes: {
  			'accordion-down': {
  				from: { height: '0' },
  				to: { height: 'var(--radix-accordion-content-height)' }
  			},
  			'accordion-up': {
  				from: { height: 'var(--radix-accordion-content-height)' },
  				to: { height: '0' }
  			},
  			'fade-in': {
  				from: { opacity: '0', transform: 'translateY(10px)' },
  				to: { opacity: '1', transform: 'translateY(0)' }
  			},
  			'fade-in-scale': {
  				from: { opacity: '0', transform: 'scale(0.95)' },
  				to: { opacity: '1', transform: 'scale(1)' }
  			},
  			'gold-shimmer': {
  				'0%': { backgroundPosition: '0% 50%' },
  				'100%': { backgroundPosition: '100% 50%' }
  			},
  			'pulse-gold': {
  				'0%, 100%': { boxShadow: '0 0 0 0 rgba(212,175,55,0.4)' },
  				'50%': { boxShadow: '0 0 0 8px rgba(212,175,55,0)' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'fade-in': 'fade-in 0.5s ease-out',
  			'fade-in-scale': 'fade-in-scale 0.4s ease-out',
  			'gold-shimmer': 'gold-shimmer 3s linear infinite',
  			'pulse-gold': 'pulse-gold 2s ease-in-out infinite'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
