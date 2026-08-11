export abstract class ListPageBase {
  loading = false;
  page = 1;
  pageSize = 10;
  total = 0;

  abstract loadData(): void;

  onPageChange(p: number): void {
    this.page = p;
    this.loadData();
  }
}
