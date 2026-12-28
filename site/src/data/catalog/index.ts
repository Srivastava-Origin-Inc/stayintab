// Every tool page, one file each under <group>/<slug>.ts. The order here is the order in menus,
// on the home page and in llms.txt. To add a tool: add its file, then import it below.

import * as t_json_formatter from './developer/json-formatter.ts';
import * as t_xml_formatter from './developer/xml-formatter.ts';
import * as t_text_compare from './developer/text-compare.ts';
import * as t_hash_generator from './developer/hash-generator.ts';
import * as t_jwt_decoder from './developer/jwt-decoder.ts';
import * as t_base64 from './developer/base64.ts';
import * as t_uuid_generator from './developer/uuid-generator.ts';
import * as t_unix_timestamp from './developer/unix-timestamp.ts';
import * as t_json_compare from './developer/json-compare.ts';
import * as t_yaml_json from './developer/yaml-json.ts';
import * as t_csv_json from './developer/csv-json.ts';
import * as t_regex_tester from './developer/regex-tester.ts';
import * as t_url_encoder from './developer/url-encoder.ts';
import * as t_password_generator from './developer/password-generator.ts';
import * as t_cron_expression from './developer/cron-expression.ts';
import * as t_qr_code_generator from './everyday/qr-code-generator.ts';
import * as t_wifi_qr_code from './everyday/wifi-qr-code.ts';
import * as t_vcard_qr_code from './everyday/vcard-qr-code.ts';
import * as t_whatsapp_qr_code from './everyday/whatsapp-qr-code.ts';
import * as t_pdf_workspace from './pdf/pdf-workspace.ts';
import * as t_ocr_pdf from './pdf/ocr-pdf.ts';
import * as t_create_fillable_pdf from './pdf/create-fillable-pdf.ts';
import * as t_merge_pdf from './pdf/merge-pdf.ts';
import * as t_split_pdf from './pdf/split-pdf.ts';
import * as t_images_to_pdf from './pdf/images-to-pdf.ts';
import * as t_compress_pdf from './pdf/compress-pdf.ts';
import * as t_pdf_to_jpg from './pdf/pdf-to-jpg.ts';
import * as t_compress_image from './image/compress-image.ts';
import * as t_resize_image from './image/resize-image.ts';
import * as t_convert_image from './image/convert-image.ts';
import * as t_word_counter from './everyday/word-counter.ts';
import * as t_mp3_cutter from './everyday/mp3-cutter.ts';
import * as t_invoice_generator from './everyday/invoice-generator.ts';
import * as t_jpg_to_pdf from './pdf/jpg-to-pdf.ts';
import * as t_png_to_pdf from './pdf/png-to-pdf.ts';
import * as t_pdf_to_png from './pdf/pdf-to-png.ts';
import * as t_webp_to_png from './image/webp-to-png.ts';
import * as t_webp_to_jpg from './image/webp-to-jpg.ts';
import * as t_png_to_jpg from './image/png-to-jpg.ts';
import * as t_jpg_to_png from './image/jpg-to-png.ts';
import * as t_avif_to_jpg from './image/avif-to-jpg.ts';
import * as t_png_to_webp from './image/png-to-webp.ts';
import * as t_png_to_ico from './image/png-to-ico.ts';
import * as t_sign_pdf from './pdf/sign-pdf.ts';
import * as t_organize_pdf from './pdf/organize-pdf.ts';
import * as t_remove_exif from './image/remove-exif.ts';
import * as t_number_base_converter from './developer/number-base-converter.ts';
import * as t_binary_to_decimal from './developer/binary-to-decimal.ts';
import * as t_text_to_binary from './developer/text-to-binary.ts';
import * as t_sql_formatter from './developer/sql-formatter.ts';
import * as t_color_converter from './developer/color-converter.ts';
import * as t_rotate_pdf from './pdf/rotate-pdf.ts';
import * as t_delete_pdf_pages from './pdf/delete-pdf-pages.ts';
import * as t_hex_to_rgb from './developer/hex-to-rgb.ts';
import * as t_rgb_to_hex from './developer/rgb-to-hex.ts';
import * as t_contrast_checker from './developer/contrast-checker.ts';
import * as t_image_color_picker from './image/image-color-picker.ts';
import * as t_remove_background from './image/remove-background.ts';
import * as t_passport_photo from './image/passport-photo.ts';
import * as t_us_passport_photo from './image/us-passport-photo.ts';
import * as t_canada_passport_photo from './image/canada-passport-photo.ts';
import * as t_uk_passport_photo from './image/uk-passport-photo.ts';
import * as t_india_passport_photo from './image/india-passport-photo.ts';
import * as t_schengen_visa_photo from './image/schengen-visa-photo.ts';
import * as t_passport_size_photo from './image/passport-size-photo.ts';
import * as t_video_to_gif from './image/video-to-gif.ts';
import * as t_mp4_to_gif from './image/mp4-to-gif.ts';
import * as t_transparent_signature from './image/transparent-signature.ts';
import * as t_remove_white_background from './image/remove-white-background.ts';
import * as t_add_page_numbers from './pdf/add-page-numbers.ts';
import * as t_watermark_pdf from './pdf/watermark-pdf.ts';
import * as t_protect_pdf from './pdf/protect-pdf.ts';
import * as t_unlock_pdf from './pdf/unlock-pdf.ts';
import * as t_excel_to_csv from './everyday/excel-to-csv.ts';
import * as t_csv_to_excel from './everyday/csv-to-excel.ts';
import * as t_compare_csv from './everyday/compare-csv.ts';
import * as t_merge_csv from './everyday/merge-csv.ts';
import * as t_remove_duplicate_rows from './everyday/remove-duplicate-rows.ts';
import * as t_qr_scanner from './everyday/qr-scanner.ts';
import * as t_barcode_generator from './everyday/barcode-generator.ts';
import * as t_compress_image_to_20kb from './image/compress-image-to-20kb.ts';
import * as t_compress_image_to_50kb from './image/compress-image-to-50kb.ts';
import * as t_compress_image_to_100kb from './image/compress-image-to-100kb.ts';
import * as t_compress_pdf_to_1mb from './pdf/compress-pdf-to-1mb.ts';
import * as t_compress_pdf_to_500kb from './pdf/compress-pdf-to-500kb.ts';
import * as t_compress_pdf_to_200kb from './pdf/compress-pdf-to-200kb.ts';
import * as t_compress_pdf_to_100kb from './pdf/compress-pdf-to-100kb.ts';
import * as t_compress_pdf_to_50kb from './pdf/compress-pdf-to-50kb.ts';
import * as t_compress_pdf_to_2mb from './pdf/compress-pdf-to-2mb.ts';
import * as t_compress_pdf_to_4mb from './pdf/compress-pdf-to-4mb.ts';
import * as t_compress_pdf_to_5mb from './pdf/compress-pdf-to-5mb.ts';
import * as t_image_to_text from './image/image-to-text.ts';
import * as t_edit_pdf from './pdf/edit-pdf.ts';
import * as t_fill_pdf_form from './pdf/fill-pdf-form.ts';
import * as t_flatten_pdf from './pdf/flatten-pdf.ts';
import * as t_pdf_metadata from './pdf/pdf-metadata.ts';
import * as t_remove_pdf_metadata from './pdf/remove-pdf-metadata.ts';
import * as t_redact_pdf from './pdf/redact-pdf.ts';
import * as t_pdf_to_text from './pdf/pdf-to-text.ts';
import * as t_extract_images_from_pdf from './pdf/extract-images-from-pdf.ts';
import * as t_percentage_calculator from './calculators/percentage-calculator.ts';
import * as t_percentage_change_calculator from './calculators/percentage-change-calculator.ts';
import * as t_age_calculator from './calculators/age-calculator.ts';
import * as t_date_difference_calculator from './calculators/date-difference-calculator.ts';
import * as t_unit_converter from './calculators/unit-converter.ts';
import * as t_kg_to_lbs from './calculators/kg-to-lbs.ts';
import * as t_time_zone_converter from './calculators/time-zone-converter.ts';
import * as t_mortgage_calculator from './calculators/mortgage-calculator.ts';
import * as t_loan_calculator from './calculators/loan-calculator.ts';
import * as t_income_tax_calculator from './calculators/income-tax-calculator.ts';
import * as t_ontario_income_tax_calculator from './calculators/ontario-income-tax-calculator.ts';
import * as t_take_home_pay_calculator from './calculators/take-home-pay-calculator.ts';
import * as t_sales_tax_calculator from './calculators/sales-tax-calculator.ts';
import * as t_hst_calculator from './calculators/hst-calculator.ts';
import * as t_compound_interest_calculator from './calculators/compound-interest-calculator.ts';
import * as t_tfsa_calculator from './calculators/tfsa-calculator.ts';
import * as t_rrsp_calculator from './calculators/rrsp-calculator.ts';
import * as t_bmi_calculator from './calculators/bmi-calculator.ts';
import * as t_tip_calculator from './calculators/tip-calculator.ts';
import * as t_discount_calculator from './calculators/discount-calculator.ts';
import * as t_case_converter from './everyday/case-converter.ts';
import * as t_fancy_text_generator from './everyday/fancy-text-generator.ts';
import * as t_sort_lines from './everyday/sort-lines.ts';
import * as t_alphabetize_list from './everyday/alphabetize-list.ts';
import * as t_remove_duplicate_lines from './everyday/remove-duplicate-lines.ts';
import * as t_find_and_replace from './everyday/find-and-replace.ts';
import * as t_lorem_ipsum_generator from './everyday/lorem-ipsum-generator.ts';
import * as t_random_number_generator from './everyday/random-number-generator.ts';
import * as t_spin_the_wheel from './everyday/spin-the-wheel.ts';
import * as t_random_name_picker from './everyday/random-name-picker.ts';
import * as t_dice_roller from './everyday/dice-roller.ts';
import * as t_flip_a_coin from './everyday/flip-a-coin.ts';
import * as t_online_timer from './everyday/online-timer.ts';
import * as t_stopwatch from './everyday/stopwatch.ts';
import * as t_countdown_timer from './everyday/countdown-timer.ts';
import * as t_typing_test from './everyday/typing-test.ts';
import * as t_pdf_to_word from './pdf/pdf-to-word.ts';
import * as t_crop_pdf from './pdf/crop-pdf.ts';
import * as t_grayscale_pdf from './pdf/grayscale-pdf.ts';
import * as t_resize_pdf from './pdf/resize-pdf.ts';
import * as t_html_formatter from './developer/html-formatter.ts';
import * as t_html_minifier from './developer/html-minifier.ts';
import * as t_css_minifier from './developer/css-minifier.ts';
import * as t_css_formatter from './developer/css-formatter.ts';
import * as t_javascript_formatter from './developer/javascript-formatter.ts';
import * as t_javascript_minifier from './developer/javascript-minifier.ts';
import * as t_markdown_editor from './developer/markdown-editor.ts';
import * as t_markdown_to_html from './developer/markdown-to-html.ts';
import * as t_svg_to_png from './image/svg-to-png.ts';
import * as t_svg_to_jpg from './image/svg-to-jpg.ts';
import * as t_crop_image from './image/crop-image.ts';
import * as t_youtube_thumbnail_size from './image/youtube-thumbnail-size.ts';
import * as t_instagram_post_size from './image/instagram-post-size.ts';
import * as t_instagram_story_size from './image/instagram-story-size.ts';
import * as t_linkedin_banner_size from './image/linkedin-banner-size.ts';
import * as t_x_header_size from './image/x-header-size.ts';
import * as t_rotate_image from './image/rotate-image.ts';
import * as t_flip_image from './image/flip-image.ts';
import * as t_add_text_to_image from './image/add-text-to-image.ts';
import * as t_watermark_image from './image/watermark-image.ts';
import * as t_merge_images from './image/merge-images.ts';
import * as t_photo_collage from './image/photo-collage.ts';
import * as t_blur_image from './image/blur-image.ts';
import * as t_pixelate_image from './image/pixelate-image.ts';
import * as t_blur_face from './image/blur-face.ts';
import * as t_iban_validator from './payments/iban-validator.ts';
import * as t_bic_validator from './payments/bic-validator.ts';
import * as t_canadian_routing_number from './payments/canadian-routing-number.ts';
import * as t_aba_routing_number from './payments/aba-routing-number.ts';
import * as t_rf_creditor_reference from './payments/rf-creditor-reference.ts';
import * as t_sepa_creditor_identifier from './payments/sepa-creditor-identifier.ts';
import * as t_luhn_check from './payments/luhn-check.ts';
import * as t_iso20022_viewer from './payments/iso20022-viewer.ts';
import * as t_pain_001_validator from './payments/pain-001-validator.ts';
import * as t_camt_053_to_csv from './payments/camt-053-to-csv.ts';
import * as t_pain_002_viewer from './payments/pain-002-viewer.ts';
import * as t_ca_address_iso20022 from './payments/ca-address-iso20022.ts';
import * as t_ach_file_viewer from './payments/ach-file-viewer.ts';
import * as t_cpa_005_file_viewer from './payments/cpa-005-file-viewer.ts';
import * as t_mt940_to_csv from './payments/mt940-to-csv.ts';
import * as t_mt103_viewer from './payments/mt103-viewer.ts';
import * as t_mt103_to_pacs008 from './payments/mt103-to-pacs008.ts';

export const entries = [
  t_json_formatter,
  t_xml_formatter,
  t_text_compare,
  t_hash_generator,
  t_jwt_decoder,
  t_base64,
  t_uuid_generator,
  t_unix_timestamp,
  t_json_compare,
  t_yaml_json,
  t_csv_json,
  t_regex_tester,
  t_url_encoder,
  t_password_generator,
  t_cron_expression,
  t_qr_code_generator,
  t_wifi_qr_code,
  t_vcard_qr_code,
  t_whatsapp_qr_code,
  t_pdf_workspace,
  t_ocr_pdf,
  t_create_fillable_pdf,
  t_merge_pdf,
  t_split_pdf,
  t_images_to_pdf,
  t_compress_pdf,
  t_pdf_to_jpg,
  t_compress_image,
  t_resize_image,
  t_convert_image,
  t_word_counter,
  t_mp3_cutter,
  t_invoice_generator,
  t_jpg_to_pdf,
  t_png_to_pdf,
  t_pdf_to_png,
  t_webp_to_png,
  t_webp_to_jpg,
  t_png_to_jpg,
  t_jpg_to_png,
  t_avif_to_jpg,
  t_png_to_webp,
  t_png_to_ico,
  t_sign_pdf,
  t_organize_pdf,
  t_remove_exif,
  t_number_base_converter,
  t_binary_to_decimal,
  t_text_to_binary,
  t_sql_formatter,
  t_color_converter,
  t_rotate_pdf,
  t_delete_pdf_pages,
  t_hex_to_rgb,
  t_rgb_to_hex,
  t_contrast_checker,
  t_image_color_picker,
  t_remove_background,
  t_passport_photo,
  t_us_passport_photo,
  t_canada_passport_photo,
  t_uk_passport_photo,
  t_india_passport_photo,
  t_schengen_visa_photo,
  t_passport_size_photo,
  t_video_to_gif,
  t_mp4_to_gif,
  t_transparent_signature,
  t_remove_white_background,
  t_add_page_numbers,
  t_watermark_pdf,
  t_protect_pdf,
  t_unlock_pdf,
  t_excel_to_csv,
  t_csv_to_excel,
  t_compare_csv,
  t_merge_csv,
  t_remove_duplicate_rows,
  t_qr_scanner,
  t_barcode_generator,
  t_compress_image_to_20kb,
  t_compress_image_to_50kb,
  t_compress_image_to_100kb,
  t_compress_pdf_to_1mb,
  t_compress_pdf_to_500kb,
  t_compress_pdf_to_200kb,
  t_compress_pdf_to_100kb,
  t_compress_pdf_to_50kb,
  t_compress_pdf_to_2mb,
  t_compress_pdf_to_4mb,
  t_compress_pdf_to_5mb,
  t_image_to_text,
  t_edit_pdf,
  t_fill_pdf_form,
  t_flatten_pdf,
  t_pdf_metadata,
  t_remove_pdf_metadata,
  t_redact_pdf,
  t_pdf_to_text,
  t_extract_images_from_pdf,
  t_percentage_calculator,
  t_percentage_change_calculator,
  t_age_calculator,
  t_date_difference_calculator,
  t_unit_converter,
  t_kg_to_lbs,
  t_time_zone_converter,
  t_mortgage_calculator,
  t_loan_calculator,
  t_income_tax_calculator,
  t_ontario_income_tax_calculator,
  t_take_home_pay_calculator,
  t_sales_tax_calculator,
  t_hst_calculator,
  t_compound_interest_calculator,
  t_tfsa_calculator,
  t_rrsp_calculator,
  t_bmi_calculator,
  t_tip_calculator,
  t_discount_calculator,
  t_case_converter,
  t_fancy_text_generator,
  t_sort_lines,
  t_alphabetize_list,
  t_remove_duplicate_lines,
  t_find_and_replace,
  t_lorem_ipsum_generator,
  t_random_number_generator,
  t_spin_the_wheel,
  t_random_name_picker,
  t_dice_roller,
  t_flip_a_coin,
  t_online_timer,
  t_stopwatch,
  t_countdown_timer,
  t_typing_test,
  t_pdf_to_word,
  t_crop_pdf,
  t_grayscale_pdf,
  t_resize_pdf,
  t_html_formatter,
  t_html_minifier,
  t_css_minifier,
  t_css_formatter,
  t_javascript_formatter,
  t_javascript_minifier,
  t_markdown_editor,
  t_markdown_to_html,
  t_svg_to_png,
  t_svg_to_jpg,
  t_crop_image,
  t_youtube_thumbnail_size,
  t_instagram_post_size,
  t_instagram_story_size,
  t_linkedin_banner_size,
  t_x_header_size,
  t_rotate_image,
  t_flip_image,
  t_add_text_to_image,
  t_watermark_image,
  t_merge_images,
  t_photo_collage,
  t_blur_image,
  t_pixelate_image,
  t_blur_face,
  t_iban_validator,
  t_bic_validator,
  t_canadian_routing_number,
  t_aba_routing_number,
  t_rf_creditor_reference,
  t_sepa_creditor_identifier,
  t_luhn_check,
  t_iso20022_viewer,
  t_pain_001_validator,
  t_camt_053_to_csv,
  t_pain_002_viewer,
  t_ca_address_iso20022,
  t_ach_file_viewer,
  t_cpa_005_file_viewer,
  t_mt940_to_csv,
  t_mt103_viewer,
  t_mt103_to_pacs008,
];
