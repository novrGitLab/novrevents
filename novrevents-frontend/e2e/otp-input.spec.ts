import { expect, test } from '@playwright/test'
import { registerViaUi } from './helpers'

test('email codes use six editable boxes with native keyboard and paste support @mobile', async ({
  page,
}) => {
  await registerViaUi(page, 'otpboxes')
  const code = page.getByRole('textbox', { name: 'Verification code' })
  const boxes = page.locator('.otp-digit')
  await expect(code).toBeFocused()
  await expect(boxes).toHaveCount(6)
  await expect(code).toHaveAttribute('autocomplete', 'one-time-code')

  await code.pressSequentially('0x12')
  await expect(code).toHaveValue('012')
  await expect(boxes.nth(3)).toHaveAttribute('data-active', 'true')
  await code.press('Backspace')
  await expect(code).toHaveValue('01')
  expect(await code.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false)

  await code.evaluate((input) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', '012 345')
    input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
  })
  await expect(code).toHaveValue('012345')
  await expect(boxes).toHaveText(['0', '1', '2', '3', '4', '5'])

  const thirdBox = await boxes.nth(2).boundingBox()
  if (!thirdBox) throw new Error('The third digit is not visible.')
  await page.mouse.click(thirdBox.x + thirdBox.width / 2, thirdBox.y + thirdBox.height / 2)
  await code.press('7')
  await expect(code).toHaveValue('017345')
  await code.press('Home')
  await code.press('ArrowRight')
  await code.press('8')
  await expect(code).toHaveValue('087345')
  await code.press('End')
  await code.press('Backspace')
  await expect(code).toHaveValue('08734')
  await code.press('Tab')
  await expect(page.getByRole('button', { name: 'Verify code' })).toBeFocused()
})
