# Quy ước đặt kiểu dữ liệu - Dự án Workdesk

## 1. Các loại dữ liệu và lý do chọn kiểu

- **ID / Khóa ngoại (`id`, `requesterId`, `workOrderId`):**
  - TS: `string` | DB: `uuid`
  - Lý do: Dùng UUID cho an toàn, tránh bị đoán số thứ tự tăng dần trên URL.

- **Mã phiếu / Email (`code`, `email`):**
  - TS: `string` | DB: `varchar(150)` (mã), `varchar(255)` (email)
  - Lý do: Mã có cả chữ lẫn số, không cộng trừ nên dùng chuỗi.

- **Tên / Tiêu đề ngắn (`name`, `title`):**
  - TS: `string` | DB: `varchar(150)` / `varchar(255)`
  - Lý do: Văn bản ngắn, giới hạn độ dài rõ ràng để khớp với giao diện hiển thị.

- **Mô tả / Nội dung dài (`description`, `opinion`, `closeReason`):**
  - TS: `string` hoặc `string | null` | DB: `text`
  - Lý do: Nội dung nhập tự do, không giới hạn độ dài.

- **Số nguyên (`revision`, `version`, `sortOrder`):**
  - TS: `number` | DB: `integer`
  - Lý do: Dùng để đếm số lượng chẵn, phiên bản hoặc thứ tự sắp xếp.

- **Tiền bạc / Đơn giá (`dailyRate`):**
  - TS: `string` | DB: `numeric(18,2)`
  - Lý do: Tiền có số lẻ và cần chính xác tuyệt đối.

- **Số ngày công (`estimatedDays`):**
  - TS: `string` | DB: `numeric(8,2)`
  - Lý do: Số ngày công có thể lẻ.

- **Ngày tháng năm (`startDate`, `endDate`, `acceptanceDate`):**
  - TS: `string | null` (định dạng `YYYY-MM-DD`) | DB: `date`
  - Lý do: Chỉ cần ngày lịch, không cần giờ phút giây.

- **Thời điểm có giờ phút giây (`createdDate`, `closedAt`, `signedAt`):**
  - Entity: `Date` hoặc `Date | null` | Response DTO: `string` hoặc `string | null` (ISO 8601 UTC) | DB: `timestamptz`
  - Lý do & múi giờ: Lưu chính xác mốc giờ phát sinh thao tác theo giờ **UTC**; khi map sang Response DTO thì chuyển sang chuỗi ISO 8601 (`.toISOString()`) để khớp kiểu JSON trả về cho FE và Swagger.

- **Trạng thái (`status`):**
  - TS: `Enum` (VD: `SupportRequestStatus`) | DB: `varchar(150)`
  - Lý do: Dùng Enum ở code để chặn truyền bậy trạng thái lạ; DB lưu `varchar(150)` để sau này thêm trạng thái mới không phải sửa bảng.

- **Cờ đúng/sai (`deletedFlag`, `canViewFinance`):**
  - TS: `boolean` | DB: `boolean`
  - Lý do: Chỉ có 2 giá trị `true/false` để check quyền hoặc xóa mềm.

- **Dữ liệu JSON (`sourceTaskSnapshot`, `metadata`):**
  - TS: `Record<string, unknown>` (hoặc khai báo interface riêng) | DB: `jsonb`
  - Lý do: Lưu nguyên trạng dữ liệu snapshot tại thời điểm thao tác.
## 2. Quy tắc dùng DTO, Luồng chạy thực tế & Interface 

- **Phân biệt `?` và `| null`:**
  - Dùng `?` ở **Request DTO** cho những trường người dùng được phép bỏ qua không gửi.
  - Dùng `| null` ở **Entity**, **Response DTO** (và Request DTO nếu API cho phép xóa giá trị về rỗng khi `PATCH`) cho những trường dưới DB có thể bị trống (`NULL`) để FE biết đường xử lý.

- **Chặn dữ liệu sai ngay ở cửa vào (Request DTO & Query DTO):**
  - Chuỗi bắt buộc phải có `@IsString()`, `@IsNotEmpty()`, `@MaxLength(150)` hoặc `@MaxLength(255)` khớp với độ dài cột dưới DB.
  - Số nguyên phải chặn số âm bằng `@IsInt()`, `@Min(0)`; tham số phân trang trên Query DTO (`page`, `limit`) dùng `@Type(() => Number)` để ép kiểu từ chuỗi URL sang số.
  - ID phải kiểm tra đúng định dạng `@IsUUID('4')`.

- **Ví dụ luồng tạo mới (`POST /api/support-requests`):**
1. `CreateSupportRequestDto` nhận dữ liệu từ FE và kiểm tra `title` (chuỗi không rỗng, giới hạn độ dài theo quy ước), `departmentId` (UUID nếu có), `priority`/`category` (đúng Enum).
2. `ValidationPipe` kiểm tra DTO trước khi `SupportRequestController` nhận và chuyển xuống `SupportRequestService`.
3. `Service` yêu cầu `SupportRequestProvider` cấp mã phiếu, lấy `requesterId` từ user đang đăng nhập, gán trạng thái mặc định và dựng dữ liệu yêu cầu.
4. `SupportRequestProvider` tạo và lưu bản ghi vào bảng `support_requests` kèm ghi `audit_logs` trong cùng một transaction..
5. `Service` dùng mapper để chọn các trường trong `SupportRequestResponseDto` rồi trả về cho FE.

* **Interface & Type:**
  - Dùng `interface` / `type` để chốt cứng cấu trúc các dữ liệu dùng chung trong nội bộ (như thông tin user đăng nhập `AuthenticatedUser`, `JwtPayload`, `FilterOptions`) và triển khai các chuẩn có sẵn của NestJS (như `CanActivate` cho Guard).
  - **Phân tách tầng xử lý (`Service` và `Provider`):** `Provider` chỉ lo thao tác truy xuất dữ liệu thô với DB; `Service` nhận dữ liệu từ DTO, xử lý logic nghiệp vụ (check điều kiện, gán quyền, xử lý giờ UTC...) rồi mới gọi xuống `Provider` và map sang Response DTO. Khi cần tách hẳn nghiệp vụ khỏi TypeORM hoặc viết mock để test độc lập, sẽ định nghĩa thêm Interface kèm DI token để `Service` gọi qua Interface thay vì phụ thuộc trực tiếp vào class `Provider`.
## 3. Quy ước tầng Repository (`...Provider`)

- **Vai trò & cách đấu nối:**
  - Mỗi module đăng ký danh sách Entity được phép thao tác qua `TypeOrmModule.forFeature([...])`.
  - Lớp `...Provider` đóng vai trò là tầng Repository — nơi duy nhất trong module được inject `@InjectRepository(Entity)` và `DataSource` để làm việc với PostgreSQL.
  - `Service` inject trực tiếp `...Provider` qua constructor (`constructor(private readonly provider: AcceptanceProvider) {}`). Tuyệt đối không để `Provider` lộ `manager` hay `Repository` của TypeORM ra cho `Service` tự mở transaction.

- **Mặc định lọc bản ghi đã xóa (`deletedFlag: false`):**
  - Mọi hàm đọc (`find`, `findOne`, `findAndCount`, QueryBuilder) trong `Provider` đều phải kèm `deletedFlag: false` (ngoại lệ duy nhất là `nextCode()` đọc sequence DB để tránh cấp trùng mã cũ, và kiểm tra trùng `email` khi đăng ký nếu DB giữ ràng buộc duy nhất trên toàn bảng).
  - Khi xóa mềm, cập nhật `deletedFlag: true`, `modifiedBy` và `modifiedDate`.

- **Thuần truy vấn DB, không dính logic nghiệp vụ hay HTTP:**
  - Đầu vào `Provider` chỉ nhận `id`, filter object nội bộ hoặc `Partial<Entity>` (không nhận Request/Query DTO của HTTP); đầu ra luôn bọc `Promise`.
  - Không truyền `actor` xuống để check quyền và không ném HTTP Exception (`NotFoundException`, `ForbiddenException`...) — không tìm thấy dữ liệu thì trả về `null` để `Service` tự quyết định.

- **Đóng gói transaction & tối ưu truy vấn:**
  - Các thao tác ghi nhiều bảng cùng lúc phải được đóng gói thành hàm nghiệp vụ dữ liệu ngay tại `Provider` bằng `this.dataSource.transaction(async (manager) => ...)` và dùng `manager.getRepository(...)`:
    - `support-requests`: lưu/cập nhật/đóng phiếu hoặc lưu/xóa mềm attachment kèm ghi `audit_logs`.
    - `acceptances`: tạo mới, cập nhật hoặc phát hành biên bản kèm `items` và ghi `audit_logs`.
    - `share-sign`: khóa dòng `share_links` khi redeem tạo `share_sessions`; ghi `acceptance_decisions` kèm cập nhật trạng thái `acceptances` và `audit_logs`.
    - `work-orders`: tạo mới hoặc xóa mềm `WorkOrder` kéo theo toàn bộ `WorkGroup` và `WorkTask` con (vì DB chỉ tự xóa dây chuyền khi xóa cứng).
  - Dùng `skip`/`take` (`findAndCount`) để phân trang danh sách dưới DB và truy vấn dữ liệu bảng con theo lô bằng `In(ids)` thay vì chạy query trong vòng lặp gây N+1.

## 4. Quy ước tầng Nghiệp vụ (...Service)

- **Vai trò & cách đấu nối:**
  - Là trung tâm xử lý logic nghiệp vụ của từng phân hệ, nằm giữa `...Controller` và `...Provider`.
  - Inject trực tiếp `...Provider` qua constructor. Tuyệt đối không inject `@InjectRepository`, `DataSource` hay gọi `provider.manager` để tự mở transaction tại `Service`.

- **Nhận `actor` kiểm tra quyền & vòng đời trạng thái:**
  - Tiếp nhận thông tin người dùng hiện tại (`actor: AuthenticatedUser`) từ Controller để kiểm tra quyền sở hữu và quyền thao tác trên từng bản ghi cụ thể (VD: chỉ người tạo hoặc người được giao mới được sửa/đóng phiếu).
  - Kiểm tra tính hợp lệ của vòng đời trạng thái trước khi cho phép ghi dữ liệu (VD: chỉ cho phép sửa biên bản ở trạng thái nháp, chặn ký đè lên phiên đã hoàn tất).

- **Chuyển `null` từ `Provider` thành HTTP Exception:**
  - Vì `Provider` thuần truy vấn DB và trả về `null` khi không tìm thấy bản ghi, `Service` chịu trách nhiệm kiểm tra kết quả trả về và ném các ngoại lệ HTTP chuẩn của NestJS (`NotFoundException`, `ForbiddenException`, `BadRequestException`, `ConflictException`).

- **Quy tắc khi hai `Service` cần gọi dữ liệu của nhau:**
  - Module sở hữu dữ liệu phải `exports` lớp `...Service` (hoặc `...Provider`) tương ứng để module khác `imports` và gọi thông qua các hàm có sẵn, tuyệt đối không truy vấn trực tiếp vào bảng của phân hệ khác.
  - Thiết kế luồng gọi một chiều từ phân hệ phụ thuộc sang phân hệ lõi để tránh vòng lặp phụ thuộc (circular dependency); nếu phát sinh gọi chéo hai chiều thì tách phần logic dùng chung ra lớp độc lập.

- **Chuẩn hóa dữ liệu & ẩn cột nội bộ qua Mapper:**
  - Chuẩn hóa tham số phân trang (`page`, `limit`), khởi tạo mốc thời gian chuẩn **UTC** (`new Date()`) và dựng dữ liệu snapshot (`jsonb`) trước khi gọi các hàm ghi trọn gói của `Provider`.
  - Mọi dữ liệu trả ra cho Controller bắt buộc phải đi qua hàm mapper riêng (`toResponse()`, `toAttachmentResponse()`) để chuyển sang Response DTO, loại bỏ hoàn toàn các cột nội bộ (`passwordHash`, `deletedFlag`, `createdBy`, `modifiedBy`, `storageKey`).
  
## 5. Quy ước tầng Giao tiếp (...Controller) & Chuẩn Response

- **Định tuyến & Phân quyền (Routing & Guards):**
  - Đặt tên endpoint theo chuẩn RESTful (danh từ số nhiều, viết thường nối bằng gạch ngang, VD: `/support-requests`, `/work-orders`, `/share-links/:id/revoke`).
  - Gắn `@UseGuards(JwtAuthGuard, RolesGuard)` và `@Roles(...)` ở cấp Controller hoặc từng route. Chỉ dùng `@Public()` cho các route không yêu cầu đăng nhập (như luồng xem/ký của `share-sign`, khi đó việc xác thực token và phiên làm việc do `Service` đảm nhiệm).

- **Kiểm soát dữ liệu đầu vào tại cửa ngõ:**
  - Mọi tham số ID trên URL (`:id`, `:attachmentId`...) bắt buộc gắn `ParseUUIDPipe` để chặn sai định dạng UUID ngay từ tầng HTTP.
  - Toàn bộ dữ liệu từ `@Body()` và `@Query()` phải đi qua Request DTO và Query DTO có decorator kiểm tra hợp lệ; không nhận tham số chuỗi rời rạc chưa kiểm tra (VD: lọc theo `workOrderId` ở query phải gom vào Query DTO có `@IsUUID('4')`).

- **Giới hạn trách nhiệm của Controller:**
  - Chỉ làm nhiệm vụ tiếp nhận HTTP request, lấy thông tin user đăng nhập (`@CurrentUser()`), gọi xuống `Service` và trả kết quả (hoặc set cookie phiên cho luồng `share-sign`).
  - Tuyệt đối không inject `...Provider`, không truy vấn DB và không viết logic nghiệp vụ hay rẽ nhánh kiểm tra quyền tại Controller.

- **Chuẩn hóa dữ liệu trả về (Response) & Mã lỗi HTTP:**
  - Không trả thẳng `Entity` ra API; mọi dữ liệu trả về phải được `Service` map qua Response DTO để ẩn toàn bộ cột nội bộ (`passwordHash`, `deletedFlag`, `createdBy`, `modifiedBy`, `storageKey`).
  - Các API lấy danh sách có phân trang phải trả về cấu trúc thống nhất gồm mảng dữ liệu (`items`) kèm thông tin phân trang (`total`, `page`, `limit`).
  - Dùng đúng mã trạng thái HTTP (`200` cho đọc/cập nhật, `201` cho tạo mới) và thống nhất để `Service` / `Guard` ném các ngoại lệ chuẩn của NestJS (`400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`).
