# 🏗️ Glanz Rental - Architecture Documentation

**Technical deep-dive into the system architecture, design decisions, and implementation details**

---

## 📋 Table of Contents

1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Data Flow](#data-flow)
5. [State Management](#state-management)
6. [Authentication & Authorization](#authentication--authorization)
7. [Database Schema](#database-schema)
8. [API Layer](#api-layer)
9. [Real-time Features](#real-time-features)
10. [Performance Optimizations](#performance-optimizations)
11. [Security](#security)
12. [Deployment](#deployment)

---

## 🎯 System Overview

Glanz Rental is a full-stack rental management system built with Next.js 16 (App Router) and Supabase. The application handles order management, customer relationships, inventory tracking, and financial operations for a rental business.

### Key Components

- **Frontend**: Next.js 16 with React 19, TypeScript, Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL, Auth, Storage, Realtime)
- **State Management**: Zustand (client state) + TanStack Query (server state)
- **UI Components**: shadcn/ui + custom components
- **Deployment**: Vercel (frontend) + Supabase (backend)

---

## 🛠️ Technology Stack

### Frontend

- **Framework**: Next.js 16.0.7 (App Router)
- **React**: 19.2.0
- **TypeScript**: 5.x
- **Styling**: Tailwind CSS v4
- **UI Library**: shadcn/ui (Radix UI primitives)
- **Icons**: Lucide React
- **Date Handling**: date-fns
- **State Management**:
  - Zustand (client-side state)
  - TanStack Query v5 (server state, caching, mutations)
- **PDF Generation**: @react-pdf/renderer
- **QR Codes**: qrcode.react
- **Image Compression**: browser-image-compression

### Backend

- **Database**: PostgreSQL (via Supabase)
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage
- **Realtime**: Supabase Realtime (WebSocket)
- **API**: Supabase REST API + RPC functions

### Development Tools

- **Linting**: ESLint
- **Type Checking**: TypeScript
- **Bundle Analysis**: @next/bundle-analyzer

---

## 📁 Project Structure

```
glanz-rental/
├── app/                          # Next.js App Router pages
│   ├── (auth)/                   # Auth route group
│   ├── (dashboard)/              # Dashboard route group
│   │   ├── orders/               # Order management
│   │   ├── customers/            # Customer management
│   │   ├── products/             # Product/inventory management
│   │   ├── staff/                # Staff management
│   │   ├── profile/              # User profile & settings
│   │   └── settings/             # Application settings
│   ├── api/                      # API routes
│   └── layout.tsx               # Root layout
│
├── components/                   # React components
│   ├── ui/                      # shadcn/ui components
│   ├── orders/                  # Order-related components
│   ├── customers/               # Customer-related components
│   ├── products/                # Product-related components
│   ├── invoice/                 # Invoice components
│   └── shared/                  # Shared/reusable components
│
├── lib/                          # Core library code
│   ├── queries/                 # TanStack Query hooks
│   ├── stores/                  # Zustand stores
│   ├── utils/                   # Utility functions
│   ├── types/                   # TypeScript types
│   └── supabase/                # Supabase client setup
│
├── public/                       # Static assets
│
└── docs/                         # Documentation
```

---

## 🔄 Data Flow

### 1. Data Fetching

```
Component → TanStack Query Hook → Supabase Client → PostgreSQL
                ↓
         Cache (React Query)
                ↓
         Component Re-render
```

### 2. Data Mutations

```
User Action → Mutation Hook → Supabase Client → PostgreSQL
                    ↓
            Optimistic Update
                    ↓
            Invalidate Queries
                    ↓
            Refetch & Update UI
```

### 3. Real-time Updates

```
PostgreSQL Change → Supabase Realtime → WebSocket → TanStack Query
                                                        ↓
                                                Invalidate Cache
                                                        ↓
                                                Component Update
```

---

## 🗂️ State Management

### Client State (Zustand)

- **UI State**: Modals, dropdowns, form states
- **User Preferences**: Theme, filters, view settings
- **Temporary Data**: Selected items, draft forms

**Example Store**:
```typescript
// lib/stores/ui-store.ts
interface UIStore {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
}
```

### Server State (TanStack Query)

- **Data Fetching**: Orders, customers, products
- **Caching**: Automatic caching with stale-while-revalidate
- **Mutations**: Create, update, delete operations
- **Optimistic Updates**: Instant UI feedback

**Example Query Hook**:
```typescript
// lib/queries/orders.ts
export function useOrders(filters: OrderFilters) {
  return useQuery({
    queryKey: ['orders', filters],
    queryFn: () => fetchOrders(filters),
    staleTime: 30000, // 30 seconds
  });
}
```

---

## 🔐 Authentication & Authorization

### Authentication Flow

1. User logs in via Supabase Auth
2. Session stored in HTTP-only cookies (via @supabase/ssr)
3. Middleware validates session on protected routes
4. User data available via `getUser()` helper

### Authorization (RLS)

**Row Level Security** policies enforce access control:

- **Branch-based Access**: Users see only their branch's data
- **Role-based Access**: Super admins see all branches
- **Resource-level**: Policies on orders, customers, products

**Example RLS Policy**:
```sql
CREATE POLICY "Users can read orders in their branch"
ON orders FOR SELECT
USING (branch_id = (SELECT branch_id FROM profiles WHERE id = auth.uid()));
```

---

## 🗄️ Database Schema

### Core Tables

- **profiles**: User profiles with branch association
- **branches**: Branch/organization information
- **customers**: Customer records
- **products**: Rental products/inventory
- **orders**: Rental orders
- **order_items**: Items within orders
- **order_payment_transactions**: Payment/refund transactions

### Key Relationships

```
profiles → branches (many-to-one)
orders → customers (many-to-one)
orders → branches (many-to-one)
orders → order_items (one-to-many)
orders → order_payment_transactions (one-to-many)
order_items → products (many-to-one)
```

### Important Fields

**Orders Table**:
- `status`: OrderStatus enum (draft, scheduled, active, etc.)
- `start_date`, `end_date`: Rental period
- `total_amount`: Calculated total (rental + fees)
- `security_deposit_amount`: Deposit amount
- `deposit_balance`: Current deposit balance (from transactions)
- `damage_fee_total`: Total damage fees
- `damage_fee_due`: Outstanding damage fees

**Order Payment Transactions**:
- `type`: deposit_collect, deposit_refund, damage_collect, damage_fee
- `amount`: Transaction amount
- `method`: Payment method (cash, card, etc.)

---

## 🔌 API Layer

### Supabase Client

**Setup** (`lib/supabase/client.ts`):
```typescript
import { createBrowserClient } from '@supabase/ssr';

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

### Query Hooks Pattern

**Standard Query** (`lib/queries/orders.ts`):
```typescript
export function useOrders(filters: OrderFilters) {
  return useQuery({
    queryKey: ['orders', filters],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('*, customers(*), branches(*)')
        .eq('branch_id', filters.branchId);
      
      if (error) throw error;
      return data;
    },
  });
}
```

**Mutation Hook**:
```typescript
export function useCreateOrder() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (orderData: CreateOrderData) => {
      const { data, error } = await supabase
        .from('orders')
        .insert(orderData)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}
```

### RPC Functions

**Database Functions** (called via `supabase.rpc()`):
- `get_orders_with_items()`: Efficient order fetching with items
- `get_dashboard_stats()`: Dashboard statistics
- `recalculate_order_balances()`: Update deposit/damage balances
- `process_order_return()`: Handle order returns

---

## 📡 Real-time Features

### Supabase Realtime

**Setup** (`lib/supabase/realtime.ts`):
```typescript
supabase
  .channel('orders')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'orders',
  }, (payload) => {
    // Handle real-time update
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  })
  .subscribe();
```

### Use Cases

- **Order Updates**: Real-time order status changes
- **New Orders**: Instant notification of new orders
- **Inventory Changes**: Product availability updates
- **Customer Updates**: Customer information changes

---

## ⚡ Performance Optimizations

### 1. Query Optimization

- **Stale-while-revalidate**: Show cached data while fetching fresh
- **Query Deduplication**: Multiple components share same query
- **Pagination**: Large lists paginated
- **Selective Fields**: Only fetch needed columns

### 2. Database Optimization

- **Indexes**: On frequently queried columns (status, dates, branch_id)
- **RPC Functions**: Complex queries as database functions
- **JSON Aggregation**: Reduce round trips (e.g., orders with items)

### 3. Frontend Optimization

- **Code Splitting**: Route-based code splitting (Next.js)
- **Image Optimization**: Next.js Image component
- **Virtual Scrolling**: TanStack Virtual for long lists
- **Memoization**: React.memo, useMemo, useCallback

### 4. Caching Strategy

- **React Query Cache**: 30s stale time for most queries
- **Browser Cache**: Static assets cached
- **CDN**: Vercel CDN for static files

---

## 🔒 Security

### 1. Authentication

- **Supabase Auth**: Secure authentication with JWT tokens
- **HTTP-only Cookies**: Session stored securely
- **CSRF Protection**: Built into Supabase

### 2. Authorization

- **Row Level Security**: Database-level access control
- **Middleware**: Route protection
- **Client-side Checks**: UI reflects user permissions

### 3. Data Validation

- **TypeScript**: Type safety
- **Zod Schemas**: Runtime validation (where used)
- **Database Constraints**: NOT NULL, CHECK, FOREIGN KEY

### 4. Input Sanitization

- **Supabase**: Automatic SQL injection prevention
- **XSS Prevention**: React's built-in escaping
- **File Upload**: Validated file types and sizes

---

## 🚀 Deployment

### Frontend (Vercel)

1. Connect GitHub repository
2. Configure environment variables
3. Deploy automatically on push to main

### Backend (Supabase)

1. Database migrations via SQL Editor
2. Environment variables in Supabase dashboard
3. Storage buckets configured
4. RLS policies enabled

### Environment Variables

**Frontend** (`.env.local`):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

**Backend** (Supabase Dashboard):
- Database URL
- Service role key (server-side only)

---

## 📝 Key Design Decisions

### 1. App Router vs Pages Router

**Chosen**: App Router (Next.js 13+)
- Better performance
- Server Components support
- Improved routing

### 2. State Management

**Chosen**: Zustand + TanStack Query
- Zustand: Simple, lightweight client state
- TanStack Query: Powerful server state management
- Avoids Redux complexity

### 3. Styling

**Chosen**: Tailwind CSS v4
- Utility-first approach
- Consistent design system
- shadcn/ui for components

### 4. Database

**Chosen**: Supabase (PostgreSQL)
- Open source
- Real-time capabilities
- Built-in auth and storage
- RLS for security

---

## 🔮 Future Considerations

1. **Offline Support**: Service workers, local storage
2. **Mobile App**: React Native or Flutter
3. **Advanced Analytics**: Reporting dashboard
4. **Multi-tenant**: Support multiple organizations
5. **API Versioning**: Public API for integrations

---

## 📚 Additional Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [TanStack Query Documentation](https://tanstack.com/query/latest)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

---

**Last Updated**: December 2024
