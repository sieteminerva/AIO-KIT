declare namespace GoogleAppsScript {
  namespace Sheets {
    namespace Schema {
      interface UpdateTableRequest {
        table?: Sheets.Schema.Table | undefined;
        fields?: string | undefined;
      }
      interface DeleteTableRequest {
        tableId?: string | undefined;
      }
      interface AddTableRequest {
        table?: Sheets.Schema.Table | undefined;
      }
      interface Table {
        tableId?: string | undefined;
        name?: string | undefined;
        range?: Sheets.Schema.GridRange | undefined;
        rowsProperties?: Sheets.Schema.TableRowProperties | undefined;
        columnProperties?: Sheets.Schema.TableColumnProperties | undefined;
      }
      interface TableRowProperties {
        headerColorStyle?: Sheets.Schema.ColorStyle | undefined;
        firstBandColorStyle?: Sheets.Schema.ColorStyle | undefined;
        secondBandColorStyle?: Sheets.Schema.ColorStyle | undefined;
        footerColorStyle?: Sheets.Schema.ColorStyle | undefined;
      }
      interface TableColumnProperties {
        columnIndex?: Integer | undefined;
        columnName?: string | undefined;
        columnTyoe?: any | undefined;
        dataValidationRule?: Sheets.Schema.ColorStyle | undefined;
      }
      interface ColorStyle {
        rgbColor?: Sheets.Schema.Color | undefined;
        themeColor?: string | undefined;
      }
    }
  }
}

